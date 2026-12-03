ALTER TABLE student_siblings
  ADD COLUMN sibling_student_id INT NULL AFTER student_id,
  ADD KEY idx_sibling_student_id (sibling_student_id),
  ADD CONSTRAINT student_siblings_ibfk_2
    FOREIGN KEY (sibling_student_id) REFERENCES students(id) ON DELETE SET NULL;