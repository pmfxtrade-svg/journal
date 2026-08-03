/**
 * Google Drive REST API integration helpers using the user's OAuth access token.
 */

export interface DriveUploadResult {
  fileId: string;
  webViewLink: string;
}

/**
 * Ensures a folder named "ZellaJournal Charts" exists and returns its ID.
 */
export async function getOrCreateFolder(accessToken: string): Promise<string> {
  const folderName = "ZellaJournal Charts";
  
  try {
    // 1. Search for existing folder
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=name='${encodeURIComponent(folderName)}' and mimeType='application/vnd.google-apps.folder' and trashed=false&fields=files(id)`;
    const searchResponse = await fetch(searchUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!searchResponse.ok) {
      throw new Error(`Failed to search Drive folders: ${searchResponse.statusText}`);
    }

    const searchData = await searchResponse.json();
    if (searchData.files && searchData.files.length > 0) {
      return searchData.files[0].id;
    }

    // 2. Create the folder if not found
    const createUrl = "https://www.googleapis.com/drive/v3/files";
    const createResponse = await fetch(createUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
      }),
    });

    if (!createResponse.ok) {
      throw new Error(`Failed to create Drive folder: ${createResponse.statusText}`);
    }

    const folder = await createResponse.json();
    return folder.id;
  } catch (error) {
    console.error("Error in getOrCreateFolder:", error);
    throw error;
  }
}

/**
 * Uploads a base64 image string to Google Drive inside the ZellaJournal folder.
 * Returns the file ID and direct view URL.
 */
export async function uploadImageToDrive(
  accessToken: string,
  base64DataUrl: string,
  fileName: string
): Promise<DriveUploadResult> {
  try {
    // Extract raw base64 data and mime type
    const mimeMatch = base64DataUrl.match(/^data:([^;]+);base64,/);
    if (!mimeMatch) {
      throw new Error("Invalid base64 image data URL format");
    }
    const mimeType = mimeMatch[1];
    const base64Content = base64DataUrl.replace(/^data:[^;]+;base64,/, "");
    
    // Convert base64 to binary ArrayBuffer
    const binaryString = atob(base64Content);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });

    // 1. Get/create folder ID
    const folderId = await getOrCreateFolder(accessToken);

    // 2. Upload file content to the media upload endpoint
    const uploadUrl = "https://www.googleapis.com/upload/drive/v3/files?uploadType=media";
    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": mimeType,
      },
      body: blob,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Failed to upload media content: ${uploadResponse.statusText}`);
    }

    const fileMeta = await uploadResponse.json();
    const fileId = fileMeta.id;

    // 3. Update metadata (name, parent folder)
    const metadataUrl = `https://www.googleapis.com/drive/v3/files/${fileId}`;
    const updateResponse = await fetch(metadataUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: fileName,
        parents: [folderId],
      }),
    });

    if (!updateResponse.ok) {
      throw new Error(`Failed to update file metadata: ${updateResponse.statusText}`);
    }

    // 4. Try to make the file public so we can view it in our client applet
    try {
      await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: "reader",
          type: "anyone",
        }),
      });
    } catch (e) {
      console.warn("Failed to set file permission to 'anyone'. Continuing with private link.", e);
    }

    // 5. Get file links
    const getUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,webViewLink,webContentLink`;
    const getResponse = await fetch(getUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!getResponse.ok) {
      throw new Error(`Failed to fetch file links: ${getResponse.statusText}`);
    }

    const fileDetails = await getResponse.json();
    return {
      fileId,
      // Fallback to webViewLink or a default placeholder
      webViewLink: fileDetails.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    };
  } catch (error) {
    console.error("Error uploading image to Drive:", error);
    throw error;
  }
}
