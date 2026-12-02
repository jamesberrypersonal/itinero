-- planner/library holds checklist templates alone (docs/spec/planner/library.md §4.1, ADR-0030): a
-- trip's creator sets the text its pages start with, so no traveller keeps page templates. Every
-- page template is deleted, a shared one included, and the column that told the two kinds apart
-- goes with them.

DELETE FROM templates WHERE kind = 'page';

ALTER TABLE templates DROP COLUMN kind;
