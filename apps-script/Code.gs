/**
 * ============================================================================
 * VIHAN VIDYAPEETH — PRE-BOARD RESULT PORTAL (2026-27)
 * Powered by Vyut Notes | Google Apps Script Backend (Code.gs)
 * ============================================================================
 *
 * SETUP:
 * 1. Open the Google Sheet: "Vihan Vidyapeeth - Pre-Board Result 2026-27"
 * 2. Go to Extensions -> Apps Script
 * 3. Paste this entire file into Code.gs and Save
 * 4. Click Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL and paste it into js/config.js -> APPS_SCRIPT_URL
 */

const SHEET_NAMES = {
  CLASS_X: 'Class_X',
  CLASS_XII: 'Class_XII',
  TEACHERS: 'Teachers',
  AUDIT_LOG: 'Audit_Log'
};

const SUBJECT_META = {
  X: {
    English: { label: 'English', code: '184', max: 80 },
    Hindi: { label: 'Hindi', code: '002', max: 80 },
    Maths: { label: 'Maths', code: '041', max: 80 },
    Science: { label: 'Science', code: '086', max: 80 },
    Social_Science: { label: 'Social Science', code: '087', max: 80 },
    IT: { label: 'Information Technology', code: '402', max: 50 }
  },
  XII: {
    English: { label: 'English Core', code: '301', max: 80 },
    Hindi: { label: 'Hindi Core', code: '302', max: 80 },
    Maths: { label: 'Mathematics', code: '041', max: 80 },
    Physics: { label: 'Physics', code: '042', max: 70 },
    Chemistry: { label: 'Chemistry', code: '043', max: 70 },
    Biology: { label: 'Biology', code: '044', max: 70 },
    Accountancy: { label: 'Accountancy', code: '055', max: 80 },
    Business_Studies: { label: 'Business Studies', code: '054', max: 80 },
    Economics: { label: 'Economics', code: '030', max: 80 },
    Physical_Education: { label: 'Physical Education', code: '048', max: 70 }
  }
};

/**
 * Health check endpoint (GET)
 */
function doGet(e) {
  return jsonResponse({
    ok: true,
    app: 'Vihan Vidyapeeth Pre-Board Result Portal 2026-27',
    poweredBy: 'Vyut Notes',
    status: 'API Ready'
  });
}

/**
 * Main JSON API endpoint (POST with text/plain to bypass CORS preflight)
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty request payload.' });
    }
    const req = JSON.parse(e.postData.contents);
    const action = req.action;

    if (action === 'login') {
      return handleLogin(req.username, req.password);
    }

    // All other actions require valid credentials
    const user = authenticateUser(req.username, req.password);
    if (!user) {
      return jsonResponse({ ok: false, error: 'Unauthorized: Invalid credentials.' });
    }

    switch (action) {
      case 'getStudents':
        return handleGetStudents(user, req.className, req.section);
      case 'saveMarks':
        return handleSaveMarks(user, req.className, req.subject, req.updates);
      case 'getMasterResult':
        return handleGetMasterResult(user, req.className, req.section);
      case 'getAuditLog':
        return handleGetAuditLog(user);
      default:
        return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Server error: ' + err.message });
  }
}

/**
 * Authenticate against Teachers sheet (case-insensitive Teacher_ID or Name)
 */
function authenticateUser(username, password) {
  const uname = String(username || '').trim().toLowerCase();
  const pwd = String(password || '').trim();
  if (!uname || !pwd) return null;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.TEACHERS);
  if (!sheet) return null;

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return null;

  const headers = data[0].map(h => String(h).trim());
  const idx = {
    id: headers.indexOf('Teacher_ID'),
    name: headers.indexOf('Name'),
    role: headers.indexOf('Role'),
    label: headers.indexOf('Subject_Label'),
    code: headers.indexOf('Subject_Code'),
    pass: headers.indexOf('Password'),
    classes: headers.indexOf('Allowed_Classes'),
    subjects: headers.indexOf('Allowed_Subjects')
  };

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const rowId = String(row[idx.id] || '').trim().toLowerCase();
    const rowName = String(row[idx.name] || '').trim().toLowerCase();
    const rowPass = String(row[idx.pass] || '').trim();

    if ((uname === rowId || uname === rowName) && pwd === rowPass) {
      const role = String(row[idx.role] || 'TEACHER').trim().toUpperCase();
      const allowedClasses = String(row[idx.classes] || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const allowedSubjectsRaw = String(row[idx.subjects] || '').trim();
      const allowedSubjects =
        role === 'ADMIN' || allowedSubjectsRaw.toUpperCase() === 'ALL'
          ? ['ALL']
          : allowedSubjectsRaw.split(',').map(s => s.trim()).filter(Boolean);

      return {
        id: String(row[idx.id]).trim(),
        name: String(row[idx.name]).trim(),
        role: role,
        subjectLabel: String(row[idx.label] || '').trim(),
        subjectCode: String(row[idx.code] || '').trim(),
        allowedClasses: allowedClasses.length ? allowedClasses : ['X', 'XII'],
        allowedSubjects: allowedSubjects
      };
    }
  }
  return null;
}

function handleLogin(username, password) {
  const user = authenticateUser(username, password);
  if (!user) {
    return jsonResponse({ ok: false, error: 'Invalid Teacher ID or Password. Please check and try again.' });
  }
  return jsonResponse({
    ok: true,
    user: user,
    subjectMeta: SUBJECT_META
  });
}

function getClassSheet(className) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (className === 'X') return ss.getSheetByName(SHEET_NAMES.CLASS_X);
  if (className === 'XII') return ss.getSheetByName(SHEET_NAMES.CLASS_XII);
  return null;
}

function canEditSubject(user, className, subject) {
  if (user.role === 'ADMIN') return true;
  if (user.allowedClasses.indexOf(className) === -1) return false;
  if (user.allowedSubjects.indexOf('ALL') !== -1) return true;
  return user.allowedSubjects.indexOf(subject) !== -1;
}

/**
 * Fetch student list and current marks for a class (optionally filtered by section)
 */
function handleGetStudents(user, className, section) {
  if (user.role !== 'ADMIN' && user.allowedClasses.indexOf(className) === -1) {
    return jsonResponse({ ok: false, error: 'Access denied for Class ' + className });
  }

  const sheet = getClassSheet(className);
  if (!sheet) {
    return jsonResponse({ ok: false, error: 'Sheet not found for Class ' + className });
  }

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    return jsonResponse({ ok: true, students: [], sections: [] });
  }

  const headers = data[0].map(h => String(h).trim());
  const subjectKeys = Object.keys(SUBJECT_META[className]);
  const allowedSubjectKeys =
    user.role === 'ADMIN' || user.allowedSubjects.indexOf('ALL') !== -1
      ? subjectKeys
      : subjectKeys.filter(s => user.allowedSubjects.indexOf(s) !== -1);

  const sectionsSet = {};
  const students = [];

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const regNo = String(row[0] || '').trim();
    if (!regNo) continue;

    const sec = String(row[1] || '').trim();
    sectionsSet[sec] = true;

    if (section && section !== 'ALL' && sec !== section) continue;

    const marks = {};
    allowedSubjectKeys.forEach(subj => {
      const colIdx = headers.indexOf(subj);
      if (colIdx !== -1) {
        marks[subj] = row[colIdx] === '' || row[colIdx] === null ? '' : row[colIdx];
      }
    });

    students.push({
      rowNumber: r + 1,
      regNo: regNo,
      section: sec,
      rollNo: row[2],
      name: String(row[3] || '').trim(),
      fatherName: String(row[4] || '').trim(),
      marks: marks
    });
  }

  return jsonResponse({
    ok: true,
    className: className,
    sections: Object.keys(sectionsSet).sort(),
    allowedSubjects: allowedSubjectKeys,
    students: students
  });
}

/**
 * Bulk save marks for a single subject in Class X or XII
 * updates = [{ regNo: '133421', marks: 74 }, { regNo: '133483', marks: 'AB' }, ...]
 */
function handleSaveMarks(user, className, subject, updates) {
  if (!canEditSubject(user, className, subject)) {
    return jsonResponse({ ok: false, error: 'You do not have permission to edit ' + subject + ' for Class ' + className });
  }

  const meta = SUBJECT_META[className] && SUBJECT_META[className][subject];
  if (!meta) {
    return jsonResponse({ ok: false, error: 'Invalid subject: ' + subject });
  }

  if (!Array.isArray(updates) || updates.length === 0) {
    return jsonResponse({ ok: false, error: 'No marks to save.' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    const sheet = getClassSheet(className);
    const data = sheet.getDataRange().getValues();
    const headers = data[0].map(h => String(h).trim());
    const subjectCol = headers.indexOf(subject);
    const updatedCol = headers.indexOf('Last_Updated');

    if (subjectCol === -1) {
      return jsonResponse({ ok: false, error: 'Subject column not found in sheet: ' + subject });
    }

    // Build Reg_No -> rowIndex map (0-based in data array)
    const regToRow = {};
    for (let r = 1; r < data.length; r++) {
      const reg = String(data[r][0] || '').trim();
      if (reg) regToRow[reg] = r;
    }

    const nowStr = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd/MM/yyyy HH:mm');
    let savedCount = 0;
    const sectionsTouched = {};

    for (let i = 0; i < updates.length; i++) {
      const item = updates[i];
      const reg = String(item.regNo || '').trim();
      const rowIdx = regToRow[reg];
      if (rowIdx === undefined) continue;

      let val = item.marks;
      if (val === '' || val === null || val === undefined) {
        val = '';
      } else if (String(val).trim().toUpperCase() === 'AB') {
        val = 'AB';
      } else {
        const num = Number(val);
        if (isNaN(num) || num < 0 || num > meta.max) {
          return jsonResponse({
            ok: false,
            error: 'Invalid marks (' + val + ') for Reg No ' + reg + '. Allowed range: 0 to ' + meta.max + ' or AB.'
          });
        }
        val = num;
      }

      const currentVal = data[rowIdx][subjectCol];
      if (String(currentVal) !== String(val)) {
        sheet.getRange(rowIdx + 1, subjectCol + 1).setValue(val);
        if (updatedCol !== -1) {
          sheet.getRange(rowIdx + 1, updatedCol + 1).setValue(nowStr + ' (' + user.name + ')');
        }
        sectionsTouched[String(data[rowIdx][1] || '').trim()] = true;
        savedCount++;
      }
    }

    if (savedCount > 0) {
      appendAuditLog(
        nowStr,
        user.name,
        user.role,
        className,
        Object.keys(sectionsTouched).sort().join(', '),
        subject,
        savedCount,
        'Updated ' + savedCount + ' student record(s)'
      );
    }

    return jsonResponse({
      ok: true,
      savedCount: savedCount,
      timestamp: nowStr,
      message: savedCount > 0 ? savedCount + ' records saved successfully.' : 'No changes detected.'
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Admin & Mr Gaurav only: Full class-wise master result sheet with totals, percentages, and completion stats
 */
function handleGetMasterResult(user, className, section) {
  if (user.role !== 'ADMIN') {
    return jsonResponse({ ok: false, error: 'Admin access required to view master class results.' });
  }

  const sheet = getClassSheet(className);
  if (!sheet) {
    return jsonResponse({ ok: false, error: 'Sheet not found for Class ' + className });
  }

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) {
    return jsonResponse({ ok: true, students: [], sections: [], subjects: [] });
  }

  const headers = data[0].map(h => String(h).trim());
  const subjectKeys = Object.keys(SUBJECT_META[className]);
  const totalCol = headers.indexOf('Total_Marks');
  const maxCol = headers.indexOf('Max_Marks');
  const pctCol = headers.indexOf('Percentage');
  const updatedCol = headers.indexOf('Last_Updated');

  const sectionsSet = {};
  const students = [];
  const subjectCompletion = {};
  subjectKeys.forEach(s => { subjectCompletion[s] = 0; });

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const regNo = String(row[0] || '').trim();
    if (!regNo) continue;

    const sec = String(row[1] || '').trim();
    sectionsSet[sec] = true;
    if (section && section !== 'ALL' && sec !== section) continue;

    const marks = {};
    subjectKeys.forEach(subj => {
      const colIdx = headers.indexOf(subj);
      const val = colIdx !== -1 ? row[colIdx] : '';
      marks[subj] = val === '' || val === null ? '' : val;
      if (marks[subj] !== '') subjectCompletion[subj]++;
    });

    students.push({
      regNo: regNo,
      section: sec,
      rollNo: row[2],
      name: String(row[3] || '').trim(),
      fatherName: String(row[4] || '').trim(),
      marks: marks,
      total: totalCol !== -1 ? row[totalCol] : '',
      maxMarks: maxCol !== -1 ? row[maxCol] : '',
      percentage: pctCol !== -1 ? row[pctCol] : '',
      lastUpdated: updatedCol !== -1 ? String(row[updatedCol] || '') : ''
    });
  }

  return jsonResponse({
    ok: true,
    className: className,
    sections: Object.keys(sectionsSet).sort(),
    subjects: subjectKeys,
    subjectCompletion: subjectCompletion,
    students: students
  });
}

function handleGetAuditLog(user) {
  if (user.role !== 'ADMIN') {
    return jsonResponse({ ok: false, error: 'Admin access required.' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.AUDIT_LOG);
  if (!sheet) return jsonResponse({ ok: true, logs: [] });

  const data = sheet.getDataRange().getValues();
  const logs = [];
  for (let r = data.length - 1; r >= 1 && logs.length < 50; r--) {
    const row = data[r];
    if (!row[0]) continue;
    logs.push({
      timestamp: String(row[0]),
      teacher: String(row[1]),
      role: String(row[2]),
      className: String(row[3]),
      section: String(row[4]),
      subject: String(row[5]),
      count: row[6],
      details: String(row[7] || '')
    });
  }
  return jsonResponse({ ok: true, logs: logs });
}

function appendAuditLog(ts, teacher, role, className, section, subject, count, details) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAMES.AUDIT_LOG);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAMES.AUDIT_LOG);
    sheet.appendRow(['Timestamp', 'Teacher_Name', 'Role', 'Class', 'Section', 'Subject', 'Records_Updated', 'Details']);
  }
  sheet.appendRow([ts, teacher, role, className, section, subject, count, details]);
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
