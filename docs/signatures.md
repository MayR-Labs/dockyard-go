# Your signature

In the PDF window, under **Sign**, you draw your name, or take it from a photo. **Keep it for next time** saves it, so that you don't draw it again. With a photo, that button is below the page when you click the signature. Dockyard keeps only the ink, not the photo, unless there was no paper that it could take away.

To keep it you give a password, the same password again, and a hint if you like. The next time you choose it under **Sign** and type the password. It then stays open until you close that window, so ten pages don't ask ten times. You can keep up to 20, each with a password of its own, and change a password or delete one in the same list.

## What protects it

- The drawing is locked with **AES-256-GCM**, with a key that **scrypt** makes from your password. In the file on your computer there is only the locked form.
- The name and the hint aren't locked: you see them before you type the password. Dockyard refuses a hint that has the password in it.
- **There is no recovery key.** If you forget the password, delete the signature and draw it again.
- It protects a signature that lies on your computer. On a PDF that you send, everybody can see it and copy it, as on paper.

## On your other computers

With [sync](sync.md) on, your signatures go along, drawn or from a photo. They leave your computer locked with their own password, and sync locks them once more. Your other computers need the signature's password to use it. A [backup](backup.md) has them too, locked.

## What it is not

It is a drawing of your name. Where the law, a bank or an office asks for a digital signature with a certificate, this isn't one.
