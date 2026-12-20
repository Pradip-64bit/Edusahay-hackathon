// Owner: Member 3 (Data) — CSV upload, validation, manual entry, sample data.
// CSV format (locked, do not change):
// student_id,attendance,marks,assignments

const SAMPLE_STUDENTS = [
  { id: 'STU001', attendance: 92, marks: 84, assignments: 95 },
  { id: 'STU002', attendance: 58, marks: 36, assignments: 45 },
  { id: 'STU003', attendance: 76, marks: 61, assignments: 70 },
  { id: 'STU004', attendance: 88, marks: 73, assignments: 90 },
  { id: 'STU005', attendance: 64, marks: 48, assignments: 55 },
  { id: 'STU006', attendance: 95, marks: 91, assignments: 98 },
];

// TODO (Member 3):
// 1. parseCSV(text) -> { students: [...], errors: [...] }
//    Validate: header names, numbers 0-100, duplicate IDs, empty rows.
//    Show friendly errors, never crash.
// 2. Manual entry form handler (add one student).
// 3. "Load sample data" button using SAMPLE_STUDENTS / data/sample.csv.
// 4. Save/load from localStorage so refresh keeps data.
