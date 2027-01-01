# API client

**Tools → API client** sends a request to an API and shows what it answers. It is for those who build or use one, as Postman and Insomnia are, without an account.

- **Write it**: the method, the address, the query, headers, sign-in (bearer, basic, or a key), and a body as JSON, text, a form, a form with files, or GraphQL. `⌘↩` sends it.
- **Or paste it.** A line for `curl`, pasted into the address, fills everything in.
- **The answer**: tidied up or as it came, as a tree or a picture, with its headers, its size and how long each part took. Copy it or save it.
- **Variables.** Write `{{base}}` or `{{token}}` anywhere, and say what they are for each place, such as “Here” and “Live”. `{{$uuid}}`, `{{$now}}` and a few more are made anew each time.
- **Keep it** with a name and in a folder. What you sent is in the history.
- **Bring others in**: collections and environments of Postman, and OpenAPI files. What you keep can be saved as a collection that Postman reads.
- **Copy as** curl, or as code for JavaScript or Python.

Requests go from your computer straight to the address. They aren't a web page, so the rules for other sites (CORS) don't apply, and your logins in Dockyard don't go along. Under **Options** you can follow redirects or not, wait longer, and take a certificate that nobody vouches for, only on this computer and your own network, such as `https://localhost`.

## Where it is

In `api.json`, on this computer only, because requests often have keys in them. Only your account can read it, and on Windows it is encrypted for your account too. It doesn't go along with [sync](sync.md), and isn't in a [backup](backup.md). If you save a collection, look at what is in it before you send it to somebody.
