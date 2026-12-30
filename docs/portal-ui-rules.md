# Portal UI rules

Every admin, teacher and student page follows these rules. Check a new page against them before it goes live.

## Page header
- Title, and one short line under it saying what the page shows.
- At most one main (blue) button. It is always the last button on the right. On a phone it is first, in full width.
- At most two other buttons beside it. Anything more goes in **More**. Use `HeaderActions` and `MoreMenu`.
- Filters never sit in the header. Downloads (PDF, Excel, CSV) may.

## Filters
- One row above the list, in a `Toolbar`: search first, then the lists.
- A choice applies at once (`FilterForm`, `CourseFilterSelect`). There is no Show button.
- On a phone the filters stack in full width.

## Rows (tables and cards)
- At most two buttons with words, then a **More** menu (`MoreMenu`) for the rest.
- Delete is always inside More, in red, and always asks first.
- The same action has the same word everywhere: Edit, Delete, Open PDF, Remind, Mark as paid.
- A row's main thing (name, title) is a link when it opens something.

## Buttons
- Three kinds only: main (blue), other (white with a border), danger (red, inside More or a confirm).
- Every button says what it does in words. An icon alone is only used with a label for screen readers.
- One height per place: 44px in the header and on phones, 40px in rows on large screens.
- Anything that changes money, deletes, or reaches other people asks first.

## Layout
- Nothing overlaps and nothing leaves the screen at 390, 768, 1024 and 1440 wide (run `lay.py`).
- Tabs that do not fit scroll, with arrows beside them, never on top of a tab.
- Empty lists say what to do next.
