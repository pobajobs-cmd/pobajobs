# Brain Tree spreadsheets: the guide

This guide is for Brain Tree 0.11.0. It covers everything a spreadsheet in a post can do: tick boxes, formats, links and dates, formulas, using cells from other posts, and every function with an example.

Most examples use this list, a post called **Things to buy**:

|    | A   | B                        | C            |
|----|-----|--------------------------|--------------|
| 1  |     | **Item**                 | **Price**    |
| 2  | ☑   | Bambu Labs X2D           | £769.00      |
| 3  | ☐   | Filament (could Amazon)  | £100.00      |
| 4  | ☐   | Multi-hotend kit         | £50.97       |
| 5  | ☑   | Korad KA3005D            | £78.45       |
| 6  | ☐   | Epsom ET-2910            | £169.99      |
| 7  | ☐   | K40+ Laser engraver      | £729.00      |
| 8  |     | **Total**                | `=SUM(C2:C7)` → **£1,897.41** |
| 9  |     | Still to buy             | `=SUMIF(A2:A7, FALSE, C2:C7)` → **£1,049.96** |

---

## 1. The basics

### Making one
- **Add it to a note.** Use **+ Add → Spreadsheet** on a board, or the spreadsheet button in a note's toolbar.
- **Make it from a checklist.** If the note already has a checklist, the new spreadsheet offers **Fill it in**. Each line becomes a row with a tick box, the item, and the price in £. It also adds a **Total** row and a **Still to buy** row.
- **Paste a checklist.** Paste lines like `- [ ] Bambu Labs X2D £769.00` into any cell and they come in the same way.
- **Paste from Excel, Numbers or Google Sheets.** Copy some cells there and paste them into a cell here. They fill the grid from that cell.
- **Open a CSV file.** **Open CSV** loads a file (Excel can save as CSV). **Save CSV** saves this spreadsheet as one.

### Moving around
- Tap a cell to type in it. The formula bar at the top shows what's really in the cell: a formula shows as the formula while you're in it, and as its result everywhere else.
- **Enter** goes down a cell, and adds a new row if you're on the last one. **Shift+Enter** goes up. **Tab** goes along, and the arrow keys move up and down.
- **Row** and **Column** add one after the selected cell. **Delete row** and **Delete column** take out the selected one. References follow their cells (see section 4).
- **Heading** makes the first row bold, like a title row.
- **Done** keeps your changes. **Cancel** asks before throwing them away.

### Tick boxes
- Type `[ ]` in a cell for an empty tick box, or `[x]` for a ticked one. You can also use the **Tick box** button.
- If the selected cell already has something in it, **Tick box** puts in a whole column of tick boxes to its left, one for each row with something in it.
- Tap a tick box to tick it, either in the editor or right in the note (you don't need to open the editor).
- A row with a ticked box is greyed and crossed out, like a done to-do.
- **In formulas, a ticked box is TRUE and an empty one is FALSE.** This is what makes "still to buy" work:
  - `=SUMIF(A2:A7, FALSE, C2:C7)` adds up the prices that aren't ticked.
  - `=COUNTIF(A2:A7, TRUE)` counts the ticked ones.
  - `=AND(A2:A7)` is TRUE only when everything is ticked.

### Formats (the Format button)
Choose a cell, then pick from the bar. Tick **Whole column** first to format the whole column (the heading row keeps its own look). A cell's own format beats its column's.

| Button | What it does |
|---|---|
| **B** *I* ~~S~~ | Bold, italic, crossed out |
| 123 | Back to plain numbers |
| £ $ € | Money: £1,234.50 |
| 0.00 | Always two decimals |
| 0 | Whole number |
| % | Percent: 0.25 shows as 25% |
| 1/1 | Date: 46354 shows as 28/11/2026 |
| ⇤ ↔ ⇥ | Left, centre, right |
| Colours | Yellow, green, red, blue, purple, orange fill (✕ takes it off) |

Formats only change how a number looks. The number underneath stays the same.

### Numbers you can type
`12`, `1,200.50`, `£12.50`, `$3`, `€4`, `-3` and `15%` (15% is 0.15) are all numbers, so formulas can add them up.

### Dates you can type
- These count as dates: `28/11/2026`, `28/11/26`, `28-11-2026`, `28.11.2026`, `2026-11-28`, `28 Nov 2026`, `28th November 2026` and `Nov 28, 2026`.
- The day always comes first (the British way), so `01/02/2026` is 1 February.
- A date shows as you typed it unless you give it the Date format.
- Behind the scenes a date is a number of days (the same numbers Excel uses), so you can do sums with dates:
  - `=B2+7` is a week later.
  - `=C2-B2` is how many days apart two dates are.

### Links
- A cell holding a web address (`https://…`, or `www.…`) is a link. In the note, tap it to open it.
- In the editor, the **Open ↗** button next to the formula bar opens the link in the selected cell.
- `=HYPERLINK("https://bambulab.com", "Bambu shop")` shows the words "Bambu shop" and opens the address.
- On a board card, links show as plain text, because tapping a card is for picking it up.

---

## 2. Formulas

A formula starts with `=`. It works something out from numbers, text and other cells, and the cell shows the answer.

### Cells and ranges

| You write | It means |
|---|---|
| `C2` | The cell in column C, row 2 |
| `$C$2` | The same cell. The `$` is allowed (as in Excel) but changes nothing here, because there's no copy-and-fill. |
| `C2:C7` | Every cell from C2 to C7 |
| `A2:C7` | A block, from A2 to C7 |
| `C2:C` | From C2 down to the last row, however many rows there are |
| `C:C` | The whole of column C |
| `B:D` | The whole of columns B to D |
| `'Things to buy'!C8` | Cell C8 of the post called "Things to buy" (see section 3) |

`C2:C` and `C:C` are handy for lists that grow, but they include **everything** in the column, totals too. If C8 is a total, `=SUM(C:C)` would count the items twice. Use `C2:C7`, or put the totals in another column.

### Typing values in a formula
- **Numbers:** `12`, `0.5`, `1.5e3`.
- **Text:** goes in double quotes, like `"paid"`. To put a quote inside text, double it: `"say ""hi"""`.
- **TRUE and FALSE:** type them as they are.
- **Percent:** `20%` is 0.2.
- **Phones:** curly quotes (‘ ’ “ ”) are fine. Brain Tree straightens them.
- **Separating the parts of a function:** use commas or semicolons. `SUM(C2:C7; 10)` works too.

### Working things out

| Sign | Does | Example | Gives |
|---|---|---|---|
| `+` `-` `*` `/` | Add, take away, times, divide | `=C2*1.2` | 922.8 |
| `^` | To the power of | `=2^10` | 1024 |
| `%` | Percent (after a number) | `=C2*20%` | 153.8 |
| `&` | Joins text | `=B2&" for £"&C2` | Bambu Labs X2D for £769 |
| `=` `<>` | Equal, not equal | `=A2=TRUE` | TRUE |
| `<` `>` `<=` `>=` | Less, more, and so on | `=C2>500` | TRUE |

**Order:**
- `-` in front of a number comes first, so `=-2^2` is 4, as in Excel.
- Then `%`, then `^`, then `*` and `/`, then `+` and `-`, then `&`, then the comparisons.
- Use brackets to change the order: `=(C2+C3)*2`.

**Comparing:**
- Text is compared without caring about capitals.
- An empty cell counts as 0 next to a number, and as FALSE next to TRUE or FALSE.

### Help while you type
- **Functions** (in the toolbar) lists every function by group, with a search box. Tap one and it goes into the cell, brackets open, ready for you to fill in.
- **As you type a name**, suggestions appear under the formula bar. Type `=SU` and you'll see SUM, SUMIF, SUMIFS and the rest. Tap one to finish the name.
- **Inside a function's brackets**, the bar shows what goes in it, with the part you're on underlined. For example, `XLOOKUP(find, look in, give back, …)`.
- In this guide, a part in `[square brackets]` can be left out.

---

## 3. Using cells from other posts

This is how one post's numbers feed another. For example, **Tom's expenses** can show what's left to buy in **Things to buy**:

| | A | B |
|---|---|---|
| 1 | **What** | **Amount** |
| 2 | Workshop kit still to buy | `='Things to buy'!C9` → £1,049.96 |
| 3 | Travel | £42.50 |
| 4 | **Total** | `=SUM(B2:B3)` → **£1,092.46** |

### Getting the reference in
There are two ways:
1. **From a post (the easy way).** Select the cell, tap **From a post**, pick the post, then tap the cell you want. It writes `='Things to buy'!C9` for you. If the cell already holds the start of a formula that ends in `+` or `(`, the reference is added to the end, so you can build up `=B3+'Things to buy'!C9`.
2. **Type it.** Put the post's title in single quotes, then `!`, then the cell: `'Things to buy'!C9`. If the title is one word with no spaces, the quotes can be left out: `Budget!C5`. A title with an apostrophe in it doubles it: `'Tom''s expenses'!B4`.

### What works
- **Any cell or range:** `'Things to buy'!C2:C7`, `'Things to buy'!C:C`.
- **Every function**, using other posts' ranges just like this post's:
  - `=SUM('Things to buy'!C2:C7)`
  - `=COUNTIF('Things to buy'!A2:A7, FALSE)`
  - `=XLOOKUP("Total", 'Things to buy'!B:B, 'Things to buy'!C:C)`
  - `=AVERAGE('Things to buy'!C2:C7, 'Tom''s expenses'!B2:B3)` (mixing posts is fine)
- **Chains.** Post A can use post B, which uses post C.

### How it keeps up
- **Live:** when Things to buy changes (you tick something, add an item, change a price), Tom's expenses shows the new numbers straight away, even if it's open on screen.
- **Renaming is safe.** References are saved by the post's hidden ID, not its title, so renaming "Things to buy" doesn't break anything. You always see and type titles. A post's title is what it's called when the editor opens.
- **Adding rows is safe.** If you add a row above the total in Things to buy, the total moves from C8 to C9, and Tom's `'Things to buy'!C8` becomes `'Things to buy'!C9` by itself (see section 4).
- **Loops are caught.** If post A uses B and B uses the same cell of A back, the cells in the loop show `#CYCLE!` instead of going round forever.

### Things to know
- Only a post's **first** spreadsheet can be used from other posts.
- Two posts with the same title: a typed title picks the one changed most recently. **From a post** always picks the exact one you tap.
- A post in the bin can't be found by its title. One already linked by ID still works.
- If the post is deleted, or no longer has a spreadsheet, the reference shows `#REF!`.

### The most robust way to pull a total
`='Things to buy'!C9` points at one cell. Brain Tree keeps it right when rows go in or out through the editor. But a lookup by name always finds the right row, whatever changes:

```
=XLOOKUP("Still to buy", 'Things to buy'!B:B, 'Things to buy'!C:C)
```

---

## 4. Adding and removing rows and columns

When you add or delete rows and columns with the buttons, every reference follows its cell, the way Excel does. That covers this spreadsheet's own formulas and other posts' formulas that use it.

| You do | What happens |
|---|---|
| Add a row above C8 | `C8` becomes `C9` |
| Add a row inside `C2:C7` | It becomes `C2:C8` |
| **Add a row straight after the last row of `C2:C7`** | **It grows to `C2:C8`.** Excel doesn't do this, but it means a new item added at the end of the list is counted in the total and "still to buy". |
| Delete a row inside `C2:C7` | It shrinks to `C2:C6` |
| Delete the row a single reference points at | That reference becomes `#REF!` |
| Add or delete a column | The same, sideways |

To add an item to the list:
1. Select the **last item**.
2. Tap **Row**.
3. Type the item in the new row.

The Total and Still to buy formulas take it in by themselves.

Opening a CSV file replaces the whole spreadsheet, so other posts' references to it aren't moved.

---

## 5. Tests (for SUMIF, COUNTIF, SUMIFS, AVERAGEIF, MAXIFS…)

Functions ending in IF or IFS take a **test**. A test is a value to match, or a comparison written as text:

| Test | Matches |
|---|---|
| `TRUE` / `FALSE` | Ticked / empty tick boxes (or TRUE/FALSE results) |
| `100` or `"100"` | Cells equal to 100 |
| `">100"` | Numbers over 100 (also `"<100"`, `">=100"`, `"<=100"`) |
| `"<>0"` | Anything that isn't 0 |
| `"paid"` | The text "paid", any capitals |
| `"<>paid"` | Anything except "paid" |
| `"*kit*"` | Text with "kit" anywhere in it (`*` means any letters) |
| `"K*"` | Text starting with K |
| `"?????"` | Text exactly five letters long (`?` means one letter) |
| `"~*"` | A real `*` (the `~` stops it being a wildcard) |
| `""` | Empty cells |
| `"<>"` | Cells with anything in them |
| `">="&TODAY()` | Dates from today on |
| `">"&E1` | More than whatever's in E1 |
| `"<"&DATE(2026,12,1)` | Dates before 1 December 2026 |

---

## 6. Every function

The functions are grouped as they are in the Functions list, and each works like Excel's function of the same name. Results are from the Things to buy table above.

### Adding up

| Function | What it does | Example → result |
|---|---|---|
| `SUM(values or ranges, …)` | Adds them up. Text and tick boxes in a range are skipped. | `=SUM(C2:C7)` → 1897.41 |
| `SUMIF(range, test, [sum range])` | Adds up the cells in *sum range* whose matching cell in *range* passes the test. Without a sum range, it adds up *range* itself. | `=SUMIF(A2:A7, FALSE, C2:C7)` → 1049.96 (still to buy) · `=SUMIF(C2:C7, ">100")` → 1667.99 |
| `SUMIFS(sum range, range1, test1, [range2, test2], …)` | Adds up where **every** test passes. | `=SUMIFS(C2:C7, A2:A7, FALSE, C2:C7, ">100")` → 898.99 (unbought and over £100) |
| `SUMPRODUCT(range1, range2, …)` | Multiplies the ranges row by row and adds those up. A ticked box counts as 1 here (Excel would count it as 0). | `=SUMPRODUCT(A2:A7, C2:C7)` → 847.45 (what's been bought) · quantities × prices: `=SUMPRODUCT(D2:D7, C2:C7)` |
| `PRODUCT(values, …)` | Multiplies them all | `=PRODUCT(2, 3, 4)` → 24 |
| `SUMSQ(values, …)` | Adds up their squares | `=SUMSQ(3, 4)` → 25 |

### Counting

| Function | What it does | Example → result |
|---|---|---|
| `COUNT(range, …)` | How many numbers (dates count) | `=COUNT(C2:C9)` → 8 |
| `COUNTA(range, …)` | How many cells aren't empty | `=COUNTA(B2:B7)` → 6 |
| `COUNTBLANK(range)` | How many are empty | `=COUNTBLANK(A1:A9)` → 3 |
| `COUNTIF(range, test)` | How many pass the test | `=COUNTIF(A2:A7, TRUE)` → 2 (ticked) · `=COUNTIF(B2:B7, "*kit*")` → 1 |
| `COUNTIFS(range1, test1, range2, test2, …)` | How many pass every test | `=COUNTIFS(A2:A7, FALSE, C2:C7, "<100")` → 1 |

**How much is done, as a percent.** Give this cell the % format:

```
=COUNTIF(A2:A7, TRUE) / COUNTA(B2:B7)
```

It shows 33.33%.

### Averages and stats

| Function | What it does | Example → result |
|---|---|---|
| `AVERAGE(range, …)` (or `AVG`) | The mean | `=AVERAGE(C2:C7)` → 316.235 |
| `AVERAGEIF(range, test, [average range])` | The mean of the ones that pass | `=AVERAGEIF(A2:A7, TRUE, C2:C7)` → 423.725 |
| `AVERAGEIFS(average range, range1, test1, …)` | The mean where every test passes | `=AVERAGEIFS(C2:C7, A2:A7, FALSE)` → 262.49 |
| `MIN(range, …)` / `MAX(range, …)` | Smallest / biggest. The answer is a date if they're all dates. | `=MAX(C2:C7)` → 769 |
| `MINIFS(range, range1, test1, …)` / `MAXIFS(…)` | Smallest / biggest that passes every test | `=MAXIFS(C2:C7, A2:A7, FALSE)` → 729 (priciest thing still to buy) |
| `MEDIAN(range, …)` | The middle value | `=MEDIAN(C2:C7)` → 134.995 |
| `MODE(range, …)` | The value that comes up most (`#N/A` if none repeat) | `=MODE(1, 2, 2, 3)` → 2 |
| `LARGE(range, k)` / `SMALL(range, k)` | The k-th biggest / smallest | `=LARGE(C2:C7, 2)` → 729 · `=SMALL(C2:C7, 1)` → 50.97 |
| `RANK(number, range, [1])` (or `RANK.EQ`) | Its place, 1 being the biggest. Put 1 at the end to count from the smallest. | `=RANK(C6, C2:C7)` → 3 |
| `PERCENTILE(range, k)` | The value k of the way up (k is 0 to 1) | `=PERCENTILE(C2:C7, 0.9)` → 749 |
| `QUARTILE(range, q)` | q = 0 (min), 1, 2 (median), 3, 4 (max) | `=QUARTILE(C2:C7, 1)` → 83.8375 |
| `STDEV(range, …)` (or `STDEV.S`) | How spread out, for a sample | `=STDEV(2,4,4,4,5,5,7,9)` → 2.138 |
| `STDEV.P(range, …)` (or `STDEVP`) | How spread out, for the whole set | `=STDEV.P(2,4,4,4,5,5,7,9)` → 2 |
| `VAR(…)` / `VAR.P(…)` | Variance (sample / whole set) | `=VAR.P(2,4,4,4,5,5,7,9)` → 4 |

### Rounding and maths

| Function | What it does | Example → result |
|---|---|---|
| `ROUND(number, [decimals])` | Rounds; halves go away from zero. A negative number of decimals rounds to tens, hundreds and so on. | `=ROUND(2.345, 2)` → 2.35 · `=ROUND(1897.41, -2)` → 1900 |
| `ROUNDUP(number, [decimals])` | Always away from zero | `=ROUNDUP(2.341, 1)` → 2.4 |
| `ROUNDDOWN(number, [decimals])` | Always towards zero | `=ROUNDDOWN(2.349, 1)` → 2.3 |
| `MROUND(number, multiple)` | To the nearest multiple | `=MROUND(7.3, 0.5)` → 7.5 |
| `CEILING(number, [multiple])` | Up to a multiple (1 if left out) | `=CEILING(4.1, 0.5)` → 4.5 · `=CEILING(C3*1.2, 5)` → 120 |
| `FLOOR(number, [multiple])` | Down to a multiple | `=FLOOR(47, 10)` → 40 |
| `INT(number)` | Down to a whole number | `=INT(7.9)` → 7 · `=INT(-7.1)` → -8 |
| `TRUNC(number, [decimals])` | Cuts the decimals off | `=TRUNC(-7.9)` → -7 |
| `MOD(number, divisor)` | The remainder | `=MOD(17, 5)` → 2 |
| `QUOTIENT(number, divisor)` | Whole times it divides | `=QUOTIENT(17, 5)` → 3 |
| `ABS(number)` | Drops a minus sign | `=ABS(-5)` → 5 |
| `SIGN(number)` | 1, 0 or -1 | `=SIGN(-12)` → -1 |
| `POWER(number, power)` | Same as `^` | `=POWER(2, 8)` → 256 |
| `SQRT(number)` | Square root | `=SQRT(144)` → 12 |
| `EXP(n)`, `LN(n)`, `LOG(n, [base])`, `LOG10(n)` | Powers of e and logs (LOG is base 10 if left out) | `=LOG(8, 2)` → 3 |
| `PI()` | 3.14159… | `=PI()*2^2` → 12.566 (circle area) |

### Logic

| Function | What it does | Example → result |
|---|---|---|
| `IF(test, if true, [if false])` | One thing or the other. Only the side that's needed is worked out, so `=IF(B2=0, 0, A2/B2)` never shows #DIV/0!. | `=IF(C2>500, "Big one", "")` → Big one |
| `IFS(test1, result1, test2, result2, …)` | The result for the first test that passes (`#N/A` if none). Use `TRUE` as the last test for "otherwise". | `=IFS(C2>500, "£££", C2>100, "££", TRUE, "£")` → £££ |
| `IFERROR(value, fallback)` | The fallback if the value is any error | `=IFERROR(VLOOKUP("Drill", B2:C7, 2, FALSE), "not on the list")` → not on the list |
| `IFNA(value, fallback)` | The fallback only for `#N/A` (a lookup that found nothing) | `=IFNA(MATCH("Drill", B2:B7, 0), 0)` → 0 |
| `SWITCH(value, match1, result1, …, [otherwise])` | The result for whichever it matches | `=SWITCH(WEEKDAY(TODAY()), 1, "Sun", 7, "Sat", "Weekday")` |
| `CHOOSE(n, option1, option2, …)` | The n-th option | `=CHOOSE(2, "low", "mid", "high")` → mid |
| `AND(tests or ranges, …)` | TRUE if all are true. Give it a column of tick boxes to ask "all ticked?". | `=AND(A2:A7)` → FALSE · `=AND(C2>0, C2<1000)` → TRUE |
| `OR(…)` | TRUE if any is true | `=OR(A2:A7)` → TRUE (something's bought) |
| `XOR(…)` | TRUE if an odd number are true | `=XOR(TRUE, FALSE)` → TRUE |
| `NOT(test)` | The opposite | `=NOT(A2)` → FALSE |
| `TRUE()`, `FALSE()` | The same as typing TRUE or FALSE | |

### Checking what's in a cell

| Function | TRUE when… | Example |
|---|---|---|
| `ISBLANK(cell)` | It's empty | `=IF(ISBLANK(C3), "price?", C3)` |
| `ISNUMBER(value)` | It's a number or a date | `=ISNUMBER(C2)` → TRUE |
| `ISTEXT(value)` | It's words | `=ISTEXT(B2)` → TRUE |
| `ISLOGICAL(value)` | It's TRUE/FALSE (a tick box is) | `=ISLOGICAL(A2)` → TRUE |
| `ISDATE(value)` | It's a date (a Brain Tree extra) | `=ISDATE(E2)` |
| `ISERROR(value)` | It's any error | `=ISERROR(1/0)` → TRUE |
| `ISERR(value)` | It's an error other than #N/A | |
| `ISNA(value)` | It's #N/A | |
| `ISEVEN(n)` / `ISODD(n)` | Even / odd | `=ISODD(ROW())` (shade every other row) |
| `NA()` | Gives #N/A on purpose | |

### Looking things up

| Function | What it does | Example → result |
|---|---|---|
| `XLOOKUP(find, look in, give back, [if none], [match], [search])` | Finds *find* in one row or column (*look in*) and gives the matching cell from *give back*. *If none* is shown when nothing matches (otherwise `#N/A`). *Match*: 0 exact (the default), -1 exact or next smaller, 1 exact or next bigger, 2 wildcards. *Search*: 1 from the top (the default), -1 from the bottom (finds the last one). | `=XLOOKUP("Korad KA3005D", B2:B7, C2:C7)` → 78.45 · `=XLOOKUP(MAX(C2:C7), C2:C7, B2:B7)` → Bambu Labs X2D |
| `VLOOKUP(find, table, column number, [FALSE])` | Finds *find* in the table's **first** column and gives that row's cell from the given column (1 is the first). **Put FALSE at the end for an exact match.** Without it, it does what Excel does: it looks for the nearest smaller value, which needs the first column sorted. With FALSE, `*` and `?` work. | `=VLOOKUP("Korad*", B2:C7, 2, FALSE)` → 78.45 |
| `HLOOKUP(find, table, row number, [FALSE])` | The same, along the top row | |
| `INDEX(range, row, [column])` | The cell at that row and column of the range (counting from 1). Row 0 or column 0 gives the whole column or row, for SUM and the like. | `=INDEX(B2:C7, 3, 2)` → 50.97 |
| `MATCH(find, range, [0])` | Its position in the range. **Use 0 for exact.** 1 (the default) means nearest smaller in a list sorted small to big; -1 means nearest bigger in a list sorted big to small. | `=MATCH("Korad KA3005D", B2:B7, 0)` → 4 |
| `XMATCH(find, range, [match])` | Like MATCH, but exact unless you say (same match codes as XLOOKUP) | `=XMATCH("Filament*", B2:B7, 2)` → 2 |
| `INDEX` + `MATCH` together | The classic lookup that works in any direction | `=INDEX(C2:C7, MATCH("Epsom*", B2:B7, 0))` → 169.99 |
| `ROWS(range)` / `COLUMNS(range)` | How many rows / columns | `=ROWS(C2:C7)` → 6 |
| `ROW([cell])` / `COLUMN([cell])` | Its row / column number (this cell's if left out) | `=ROW()` in C9 → 9 |

Lookups ignore capitals (`"korad*"` finds "Korad KA3005D"). They all work across posts:

```
=XLOOKUP("Total", 'Things to buy'!B:B, 'Things to buy'!C:C)
```

### Text

| Function | What it does | Example → result |
|---|---|---|
| `CONCAT(text or ranges, …)` (or `CONCATENATE`) | Joins them (same as `&`) | `=CONCAT(B2, " - ", C2)` → Bambu Labs X2D - 769 |
| `TEXTJOIN(between, skip empty, text or ranges, …)` | Joins with something between. TRUE skips empty cells. | `=TEXTJOIN(", ", TRUE, B2:B4)` → Bambu Labs X2D, Filament (could Amazon), Multi-hotend kit |
| `LEN(text)` | How many characters | `=LEN("Korad")` → 5 |
| `LEFT(text, [n])` / `RIGHT(text, [n])` | The first / last n characters (1 if left out) | `=LEFT(B2, 5)` → Bambu |
| `MID(text, start, n)` | n characters from position *start* | `=MID("KA3005D", 3, 4)` → 3005 |
| `FIND(find, in text, [start])` | Where it is, capitals counting (`#VALUE!` if missing) | `=FIND("Labs", B2)` → 7 |
| `SEARCH(find, in text, [start])` | The same, ignoring capitals, with `*` and `?` allowed | `=SEARCH("labs", B2)` → 7 |
| `SUBSTITUTE(text, old, new, [which one])` | Swaps words (all of them, or just the n-th) | `=SUBSTITUTE("a-b-c", "-", " ")` → a b c |
| `REPLACE(text, start, n, new)` | Swaps n characters at a position | `=REPLACE("2025", 4, 1, "6")` → 2026 |
| `TEXTBEFORE(text, before, [if none])` / `TEXTAFTER(…)` | The part before / after something | `=TEXTBEFORE("Filament (could Amazon)", " (")` → Filament · `=TEXTAFTER("tom@mail.com", "@")` → mail.com |
| `UPPER(text)` / `LOWER(text)` / `PROPER(text)` | CAPITALS / small / Capital Each Word | `=PROPER("tom's expenses")` → Tom's Expenses |
| `TRIM(text)` | Takes out extra spaces | `=TRIM("  a   b ")` → a b |
| `REPT(text, times)` | Repeats it (a quick bar chart) | `=REPT("█", C3/20)` → █████ |
| `EXACT(a, b)` | TRUE if exactly the same, capitals too | `=EXACT("Tom", "tom")` → FALSE |
| `TEXT(number, "pattern")` | A number or date as text, in a pattern (see below) | `=TEXT(C2, "£#,##0.00")` → £769.00 |
| `FIXED(number, [decimals], [TRUE = no commas])` | As text with that many decimals | `=FIXED(1234.5, 1)` → 1,234.5 |
| `POUNDS(number, [decimals])` (or `DOLLAR`) | As money text in £ | `="Left: "&POUNDS(C9)` → Left: £1,049.96 |
| `VALUE(text)` | Number-looking text as a number | `=VALUE("£12.50")` → 12.5 |
| `CHAR(code)` | The character with that code | `=CHAR(9733)` → ★ |

**Patterns for TEXT:**

| Pattern | 1234.5 shows as | | Pattern | 28/11/2026 shows as |
|---|---|---|---|---|
| `0` | 1235 | | `dd/mm/yyyy` | 28/11/2026 |
| `0.00` | 1234.50 | | `d mmm yyyy` | 28 Nov 2026 |
| `#,##0` | 1,235 | | `dddd d mmmm` | Saturday 28 November |
| `£#,##0.00` | £1,234.50 | | `ddd` | Sat |
| `0.0%` (of 0.256) | 25.6% | | `mmmm yyyy` | November 2026 |
| `0 "items"` | 1235 items | | `yyyy-mm-dd` | 2026-11-28 |
| `00000` (of 42) | 00042 | | `hh:mm` (of NOW()) | 14:05 |

- **Number patterns:**
  - `0` is a digit that's always shown.
  - `#` is a digit shown only if needed.
  - `,` turns on thousands commas.
  - `%` multiplies by 100 and adds a % sign.
  - Words in "quotes" and symbols like £ are kept as they are.
- **Date patterns:**
  - `d` and `dd` give the day number, `ddd` the short day name and `dddd` the full day name.
  - `m` and `mm` give the month number, `mmm` the short month name and `mmmm` the full month name.
  - `yy` and `yyyy` give the year.
  - `hh:mm` gives the time. An `m` straight after an `h` means minutes.
  - Add `AM/PM` for 12-hour time.

### Dates

| Function | What it does | Example → result |
|---|---|---|
| `TODAY()` | Today's date | `=TODAY()` → 28/11/2026 |
| `NOW()` | Today with the time | `=NOW()` → 28/11/2026 14:05 |
| `DATE(year, month, day)` | A date. Too many days or months roll over, so `DATE(2026, 13, 1)` is 1 Jan 2027. | `=DATE(2026, 12, 25)` → 25/12/2026 |
| `DATEVALUE(text)` | Date text as a date number | `=DATEVALUE("25 Dec 2026")` → 46381 |
| `DAY(date)`, `MONTH(date)`, `YEAR(date)` | Its parts | `=MONTH(TODAY())` → 11 |
| `WEEKDAY(date, [type])` | Day of the week: Sunday 1 … Saturday 7. Type 2: Monday 1 … Sunday 7. | `=WEEKDAY(DATE(2026,11,28))` → 7 |
| `WEEKNUM(date, [2])` | Week of the year (put 2 for weeks starting Monday) | |
| `ISOWEEKNUM(date)` | The ISO week number (the one diaries use) | `=ISOWEEKNUM(DATE(2026,11,28))` → 48 |
| `HOUR(time)`, `MINUTE(time)` | Parts of a time | `=HOUR(NOW())` |
| `DAYS(end, start)` | Days between | `=DAYS(DATE(2026,12,25), TODAY())` → 27 |
| `DATEDIF(start, end, unit)` | Whole units between: `"D"` days, `"M"` months, `"Y"` years, `"YM"` months left over after the years, `"MD"` days left over after the months, `"YD"` days since the last anniversary | `=DATEDIF(DATE(1990,5,15), TODAY(), "Y")` → 36 (an age) |
| `EDATE(date, months)` | The same day, so many months on (or back, with a minus) | `=EDATE(DATE(2026,1,31), 1)` → 28/02/2026 |
| `EOMONTH(date, months)` | The last day of the month, so many months on (0 for this month) | `=EOMONTH(TODAY(), 0)` → 30/11/2026 |
| `NETWORKDAYS(start, end, [holidays])` | Weekdays between, counting both ends, skipping any dates in the *holidays* range | `=NETWORKDAYS(TODAY(), DATE(2026,12,24))` → 19 |
| `WORKDAY(start, days, [holidays])` | The date that many weekdays on | `=WORKDAY(DATE(2026,11,27), 1)` → 30/11/2026 (Friday → Monday) |

**Sums with dates:**
- A date plus a number is a date: `=TODAY()+30`.
- One date minus another is a number of days: `=DATE(2026,12,25)-TODAY()`.
- If a result shows as a big number like 46381, give it the **Date** format (1/1).
- If a number of days shows as a date, give it **123** or **0**.
- `TODAY()` is worked out whenever the spreadsheet is drawn, so it's up to date when you open the note.

### Money

These work the way Excel's do: money you pay out is negative, so put a `-` in front for a positive answer. The rate is per payment, so for monthly payments divide a yearly rate by 12.

| Function | What it does | Example → result |
|---|---|---|
| `PMT(rate, payments, amount, [left at end], [1 = pay at start])` | The payment each time on a loan | Bambu on 12 months at 9.9% a year: `=-PMT(9.9%/12, 12, 769)` → 67.57 |
| `FV(rate, payments, payment, [now], [1])` | What regular saving grows to | £50 a month for a year at 4%: `=FV(4%/12, 12, -50)` → 611.12 |
| `PV(rate, payments, payment, [left at end], [1])` | What future payments are worth now | `=PV(5%/12, 24, -100)` → 2279.39 |

### Links

| Function | What it does | Example |
|---|---|---|
| `HYPERLINK("https://…", [name])` | A link you can tap, showing the name | `=HYPERLINK("https://uk.store.bambulab.com", "Buy it")` |

You can build the address from other cells:

```
=HYPERLINK("https://www.amazon.co.uk/s?k="&SUBSTITUTE(B3, " ", "+"), "Search Amazon")
```

---

## 7. Errors and what they mean

| Shows | Means | Usual fix |
|---|---|---|
| `#DIV/0!` | Divided by zero (or an average of nothing) | `=IF(B2=0, 0, A2/B2)` or `IFERROR` |
| `#N/A` | A lookup found nothing (or `IFS`/`SWITCH` had no match) | Check the spelling; use `FALSE` in VLOOKUP; wrap in `IFNA(…, "none")` |
| `#NAME?` | No function by that name, or a word that isn't in quotes | Check the name (Functions has the list); put text in "double quotes" |
| `#VALUE!` | Text where a number was needed, a range where one cell was needed, or a value out of range | Check the cells it uses |
| `#REF!` | A cell that was deleted, or another post that can't be found (deleted, renamed with a typed title that no longer matches, or no spreadsheet) | Point it at the right cell or post again |
| `#NUM!` | A sum that can't be done (square root of a minus number, an impossible date) | |
| `#CYCLE!` | The formula ends up using itself, maybe through other cells or posts | Break the loop. For example, `=SUM(C:C)` in column C counts itself, so use `=SUM(C2:C7)`. |
| `#ERROR!` | The formula can't be read: a missing bracket, a stray symbol | Count the brackets; check commas and quotes |

An error passes along to anything that uses it. Fix the first one and the others clear.

---

## 8. Recipes

**Shopping list with "still to buy"** (the Things to buy table above):

| Cell | Formula |
|---|---|
| Total | `=SUM(C2:C7)` |
| Still to buy | `=SUMIF(A2:A7, FALSE, C2:C7)` |
| Spent so far | `=SUMIF(A2:A7, TRUE, C2:C7)` |
| Items left | `=COUNTIF(A2:A7, FALSE)&" of "&COUNTA(B2:B7)&" left"` → 4 of 6 left |
| Done (% format) | `=COUNTIF(A2:A7, TRUE)/COUNTA(B2:B7)` |
| All bought? | `=IF(AND(A2:A7), "All done 🎉", "Still shopping")` |
| Most expensive left | `=XLOOKUP(MAXIFS(C2:C7, A2:A7, FALSE), C2:C7, B2:B7)` → K40+ Laser engraver |

**A budget that pulls from other posts** (Tom's expenses):

| | A | B |
|---|---|---|
| 1 | **What** | **Amount** |
| 2 | Workshop kit to buy | `=XLOOKUP("Still to buy", 'Things to buy'!B:B, 'Things to buy'!C:C)` |
| 3 | Workshop kit bought | `=SUMIF('Things to buy'!A2:A7, TRUE, 'Things to buy'!C2:C7)` |
| 4 | Budget | £2,500 |
| 5 | **Left** | `=B4-B2-B3` |
| 6 | Status | `=IF(B5<0, "Over by "&POUNDS(-B5), "OK")` |

**Quantities and line totals:** add a column D for how many, then put `=C2*D2` in E2 for each row, and `=SUMPRODUCT(C2:C7, D2:D7)` for the grand total.

**VAT:**
- Price without VAT, from a price with it: `=C2/1.2`.
- Just the VAT: `=C2-C2/1.2`.
- Rounded to the penny: `=ROUND(C2/1.2, 2)`.

**Dates and countdowns** (give date results the Date format, and day counts 0):

| Want | Formula |
|---|---|
| Days until | `=DATE(2026,12,25)-TODAY()` |
| Overdue? | `=IF(B2<TODAY(), "Overdue", "")` |
| Due in a month | `=EDATE(B2, 1)` |
| Pay day (last weekday of the month) | `=WORKDAY(EOMONTH(TODAY(), 0)+1, -1)` |
| Spent this month | `=SUMIFS(C2:C50, B2:B50, ">="&EOMONTH(TODAY(), -1)+1, B2:B50, "<="&EOMONTH(TODAY(), 0))` |
| Nice date | `=TEXT(B2, "ddd d mmm")` → Sat 28 Nov |

**Grades and bands:**

```
=IFS(C2>=500, "Big", C2>=100, "Medium", TRUE, "Small")
```

**Look up a price by name, kindly:**

```
=IFERROR(VLOOKUP(E1, B2:C7, 2, FALSE), "Type an item in E1")
```

---

## 9. How it differs from Excel

- **Size:** up to 26 columns (A–Z) and 300 rows. Each cell holds up to 1,000 characters.
- **No spilling or array formulas.** Functions that give back a whole list (FILTER, SORT, UNIQUE, SEQUENCE) aren't here, and you can't write `SUM((A2:A7=FALSE)*C2:C7)`. Use SUMIF, SUMIFS or SUMPRODUCT instead.
- **Left out on purpose:**
  - **RAND and RANDBETWEEN** would change every time the screen redraws.
  - **INDIRECT and OFFSET** build references out of text, which can't follow renamed posts or moved rows.
- **No named ranges, and no copy-and-fill** (so `$` does nothing).
- **Friendlier than Excel in a few places:**
  - Tick boxes count as 1 in SUMPRODUCT.
  - Text that looks like a number (`"5"`) matches the number 5.
  - Non-empty text counts as TRUE in IF.
  - Joining a date to text gives the date (`"Due "&B2` → Due 28/11/2026). Excel would give a number.
  - A range grows when you add a row straight after it.
- **Dates are day-first** (28/11/2026), and day-first is how they show.
- **Other posts' cells** are a Brain Tree extra: `'Post title'!C8`. In Excel that syntax means another sheet tab, and it works the same way here.

