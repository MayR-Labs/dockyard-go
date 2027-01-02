# Data editor

**Tools → Data editor** reads, changes and turns into each other: JSON, YAML, TOML, XML, CSV and TSV. Markdown is shown as a page, and **Edit** opens it in the Markdown editor.

Choose a file, drop it there, paste with `⌘V`, or begin a new one. A file that you downloaded has **Look at it** in its message, and **Open it in the Data editor** in the developer kit takes along the JSON that you have there. Nothing leaves your computer.

A page that is only data is still shown so that you can read it, as before. **Data editor**, above it, opens it here as a copy that you can change. The page stays as it is.

## As a tree, a table or text

They are the same data. What you change in one is changed in the others, and `⌘Z` takes back the last change wherever you made it. Only what you change is written anew, so the order of names, long numbers such as `12345678901234567890`, and the way that the rest is written stay as they were.

| | Tree | Table | Text |
|---|---|---|---|
| JSON | You can change it | You can change single values | You can change it |
| CSV and TSV | To look at | You can change it | You can change it |
| YAML, TOML and XML | To look at | To look at | You can change it |

In the tree of JSON:

| Key | What it does |
|---|---|
| `↵`, or a double click | Edit the value |
| `F2` | Rename |
| `⇧↵` | Add one, inside or after |
| `⌥↑` `⌥↓` | Move it up or down |
| `⌘D` | The same once more |
| `⌘X` `⌘C` `⌘V` | Cut, copy, and paste somewhere else |
| `⌫` | Delete |

On Windows and Linux it is `Ctrl` in place of `⌘`, and `Alt` in place of `⌥`. Beside the value is what kind it is: text, number, yes or no, nothing, object or list. Choose another one to turn it into that, and Dockyard says so if it can't be. A value that you add is a number if it looks like one.

In a table, type to replace a cell, or press `↵` to edit it. `Tab` goes to the next one. **Row** and **Column** add, move and delete, and **Column** also renames. Sort by a column and choose **Keep this order** to write the rows like that. There are no formulas: for those, use a spreadsheet.

## Mistakes

A mistake in the text is marked on its line while you write, and below it says what is wrong, such as “There is a comma too many before this”. The tree and the table come back when it is mended.

**Check** compares JSON, YAML and TOML with a JSON Schema, if you have one. Each thing that isn't as the schema says is in a list, and a click goes to it. Schemas that point to others on the internet aren't fetched.

**Tidy** writes JSON in neat lines or as short as it can be, or sorts its names.

## Save as

`⌘S` saves a copy in your Downloads, and never over the file that you opened. Pressed again, it saves over that copy. Choose another kind to turn it into that, and **before** it is saved you see what can't be kept. For example:

- YAML and TOML can have comments, and JSON can't.
- In XML and CSV everything is text.
- TOML has nothing for an empty value, and only whole numbers up to 19 digits.
- Only a list can be a table. What has more inside goes in its cell as JSON.

A file in an old encoding, such as Windows-1252 or UTF-16, is saved as UTF-8. Line ends and the mark at the beginning of a file stay as they were.

Files up to 150 MB can be opened. In a very large one, the text has no colours.
