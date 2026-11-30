-- Page templates in planner/library (docs/spec/planner/library.md §4.1): each template is a
-- checklist template or a page template, by its kind. Every template held before is a checklist's.

ALTER TABLE templates ADD COLUMN kind TEXT NOT NULL DEFAULT 'checklist';
