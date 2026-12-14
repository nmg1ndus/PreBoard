/**
 * Vihan Vidyapeeth — Pre-Board Result Portal Configuration
 * Replace APPS_SCRIPT_URL with your deployed Google Apps Script Web App URL.
 */
window.PORTAL_CONFIG = {
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycby1wWxGxXZPg6Xt1DlLsRF7Jgmod3V4fST7PIaiqO1Igr8mE7XnI6BYRzycJ2_gq5IBsw/exec",
  SCHOOL_NAME: "VIHAN VIDYAPEETH",
  SCHOOL_SUBTITLE: "Pakari, Vaina, Sagarpali, Ballia | Affiliation No. 2134827",
  EXAM_TITLE: "Pre-Board Examination 2026–27",
  EXAM_DATES: "07 Dec 2026 – 12 Dec 2026",
  POWERED_BY: "Vyut Notes",
  TEACHER_DIRECTORY: [
    { id: "admin", label: "Admin (Principal / Exam Cell)", tag: "Full Admin" },
    { id: "gaurav", label: "Mr Gaurav — IT (802)", tag: "Admin + IT" },
    { id: "alok", label: "Mr Alok — Hindi (302)", tag: "X & XII" },
    { id: "shashikant", label: "Mr Shashikant — Maths (041)", tag: "X & XII" },
    { id: "priti", label: "Ms Priti — Biology / Science (044)", tag: "X & XII" },
    { id: "snehlata", label: "Ms Snehlata — English (301)", tag: "X & XII" },
    { id: "nitish", label: "Mr Nitish — Social Science (087)", tag: "Class X" },
    { id: "nitin", label: "Mr Nitin — Chemistry / Science (043)", tag: "X & XII" },
    { id: "jitendra", label: "Mr Jitendra — Physics / Science (042)", tag: "X & XII" },
    { id: "umesh", label: "Mr Umesh — Accountancy & BSt (055/054)", tag: "Class XII" },
    { id: "anuj", label: "Mr Anuj — Economics (030)", tag: "Class XII" },
    { id: "shubham", label: "Mr Shubham — Physical Education (048)", tag: "Class XII" }
  ],
  SUBJECT_META: {
    X: {
      English: { label: "English", code: "184", max: 80 },
      Hindi: { label: "Hindi", code: "002", max: 80 },
      Maths: { label: "Maths", code: "041", max: 80 },
      Science: { label: "Science", code: "086", max: 80 },
      Social_Science: { label: "Social Science", code: "087", max: 80 },
      IT: { label: "Information Technology", code: "402", max: 50 }
    },
    XII: {
      English: { label: "English Core", code: "301", max: 80 },
      Hindi: { label: "Hindi Core", code: "302", max: 80 },
      Maths: { label: "Mathematics", code: "041", max: 80 },
      Physics: { label: "Physics", code: "042", max: 70 },
      Chemistry: { label: "Chemistry", code: "043", max: 70 },
      Biology: { label: "Biology", code: "044", max: 70 },
      Accountancy: { label: "Accountancy", code: "055", max: 80 },
      Business_Studies: { label: "Business Studies", code: "054", max: 80 },
      Economics: { label: "Economics", code: "030", max: 80 },
      Physical_Education: { label: "Physical Education", code: "048", max: 70 }
    }
  }
};
