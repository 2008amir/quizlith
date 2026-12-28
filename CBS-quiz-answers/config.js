
// Address of the CBS Quiz Answers website. Members sign in there, and the extension
// reuses that sign-in. Change this, and the first "matches" entry in manifest.json,
// when the published address of the app changes. A custom domain must also be added
// to "host_permissions" in manifest.json.
const CBS_SERVER_URL = "https://bright-idea-garden-293.lovable.app";
// Public website address. The pages opened after installing and after removing the
// extension live here.
const CBS_SITE_URL = "https://quizlith.codebreakers.uk";
const CBS_API_URL = `${CBS_SERVER_URL}/api/public/solve`;
