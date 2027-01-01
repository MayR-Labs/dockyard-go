# Text from pictures

**Tools → Text from pictures** reads the words of a photo, a screenshot or a scanned PDF, so that you can copy, change or search them. Drop files on it, paste a picture with `⌘V`, or choose them. In [Image tools](tools.md) the same is under **Text**.

It is no AI service, and nothing is sent anywhere: [Tesseract](https://github.com/tesseract-ocr/tesseract), an open program for reading print, does it on your computer.

- **Flowing text** puts the lines of a paragraph together, and words that were cut at the end of a line. **Line by line** keeps them as they stand in the picture.
- Click a line in the picture to copy only that one. If the picture was hard to read, Dockyard says so.
- Turn a picture that lies on its side.
- Copy the text, save it, or open it as a Markdown document.

## Languages

English comes along. Arabic, Chinese (simplified), Dutch, French, German, Hindi, Italian, Portuguese, Russian, Spanish, Swahili and Yoruba are fetched once when you choose them, from the [files of Tesseract](https://github.com/tesseract-ocr/tessdata_fast) on GitHub, 1 to 6 MB each. Dockyard checks that they are what they should be. Your pictures don't go there. You can read in up to three at once.

## What it is good at

Print: pages, receipts, signs, screenshots. Handwriting, fancy letters and blurred photos come out wrong or not at all. Names, amounts and dates can be read wrong too, so look at them before you rely on them.
