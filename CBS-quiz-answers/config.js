
// Address of the CBS Quiz Answers website. Members sign in there, and the extension
// reuses that sign-in. Change this, and the first "matches" entry in manifest.json,
// when the published address of the app changes. A custom domain must also be added
// to "host_permissions" in manifest.json.
const CBS_SERVER_URL = "https://id-preview--c59ab4ee-e72c-5b2d-9e59-83920ed206a9.lovable.app";
const CBS_API_URL = `${CBS_SERVER_URL}/api/public/solve`;
