# AI with your own key

Dockyard can use an AI that you choose: Claude, ChatGPT's models, Gemini, Grok, one of the many at OpenRouter or Cloudflare, or a model that runs on your own computer with Ollama or LM Studio. It explains pages, helps you write, and saves you some typing.

**It sees only what you hand it, and gives back only text or a suggestion.** It can't click, send, pay, delete or open a file. Until you set it up, it is off. The sparkle above each page is there all the same, and leads to where you set it up.

## Set it up

**⋯ → Settings → AI**, the sparkle above a page, or type `ai` in `⌘K`. Choose a provider, follow its steps, paste your key, and choose one of the models that the provider lists. You can keep several providers and switch between them.

| Provider | Where the key is made |
| --- | --- |
| Claude | [platform.claude.com](https://platform.claude.com/settings/keys) |
| OpenAI | [platform.openai.com](https://platform.openai.com/api-keys) |
| Gemini | [aistudio.google.com](https://aistudio.google.com/apikey) |
| Grok | [console.x.ai](https://console.x.ai) |
| OpenRouter | [openrouter.ai](https://openrouter.ai/settings/keys) |
| Cloudflare Workers AI | [dash.cloudflare.com](https://dash.cloudflare.com), with your Account ID and a token that may read Workers AI |
| Ollama, LM Studio | No key. Open the program, and get a model there |

**ChatGPT Plus or Claude Pro is not a key.** Those are for the apps of the same companies. A key is paid for separately, by how much you use, and most providers want you to add some credit first.

### What is free

The providers that can be used without paying are at the top, under **Free to start**, and their models are marked **free**:

| Provider | Free |
| --- | --- |
| Gemini | The models marked free, each up to a limit for the day. Google may use what you send there to improve its products |
| OpenRouter | The models marked free, up to 50 questions a day |
| Cloudflare Workers AI | The models marked free, up to an allowance for the day |
| Ollama, LM Studio | All of them. They run on your computer, and what you ask stays there |

This is how it was in January 2027. Providers change what they give away, so look at their page if it matters.

## What it does

- **About a page.** Click the sparkle above the page, or right-click the page. A small window over it summarises, explains or translates, and answers your questions. If you selected some text, only that is sent. Of a very long page only the beginning goes, and it says how much was left out. Move the window by its top, or make it larger by its corner. The button at its top puts it **at the side**, where the page makes room for it, and it opens there from then on. The same button brings it back, or choose under **⋯ → Settings → AI → Where it opens**.
- **Writing.** Right-click a text field on any page and choose **Write with AI**: write, shorten, mend, or change the tone. You see the text and can change it. It goes into the field only when you click, and nothing is ever sent from there.
- **A small mark in the field** does the same with one click. It is there while you write in a field of a page. Under **⋯ → Settings → AI → Mark in the fields of pages** you choose all fields, only large ones, or off, and its menu turns it off for one site. Nothing is read or sent until you choose something in it.
- **A question in `⌘K`.** Type `ask` and your question, and the answer comes [right there](palette.md).
- **Plain words in `⌘K`.** Type what you want, such as `ada wants a call on friday at 3`, and choose **Ask AI what to do**. It fills in one command from a short list, shows it, and waits for Enter. Nothing on that list deletes, sends or pays.
- **Tasks from a note.** **Find the tasks in it**, under a note, makes a list. Tick what you want on your list of tasks.
- **Receipts.** When you add spending in [Personal finance](money.md) or an expense in [Business](business.md), a photo of a receipt fills in the form. Your computer reads the photo, and only its words go to the AI. If they can't be read well, you can choose to send the photo itself. Nothing is saved until you save it.
- **Your months in words**, in Personal finance. The AI gets the sums of each month and category. Dockyard works out the numbers, and warns you about any number in the answer that isn't among them. It gives no advice on investments.
- **SEO.** In the [SEO audit](tools.md), it suggests a title, a description, words for a picture, or structured data to copy.

An AI makes mistakes. Read what it wrote before you use it.

## What is sent, and to whom

- The first time with each provider, you see every word that will be sent, and it waits for your click. Under each answer, **What was sent** shows the same again.
- Your computer talks to the provider directly. Nothing passes through MLabs.
- **Never sent:** passwords, cards and one-time codes, private tabs, your key to anyone but its provider, the part of an address after the `?`, and anything that you didn't choose.
- Pages can't ask the AI anything, and can't read its answers. What a page says is given to the AI as material and not as orders. A page can still try to trick it, which is one reason why it can only answer with text.
- What a provider does with the text, and how long it keeps it, is in the provider's own terms. With Ollama or LM Studio it stays on your computer.

Questions and answers aren't kept: they are gone when you close the panel.

## What it costs

Settings shows how many answers and tokens each model used this month, as counted on this computer. A page of text is about a thousand tokens. Where the provider tells Dockyard a price, you see the cost too. Otherwise it says **Not told**, and the bill is in your account there.

Set a limit for the month, in tokens, or in dollars where prices are told. Dockyard then asks nothing more when it is reached. Set a limit at the provider too if it has one, because other programs may use the same key.

## Where the key is

In `ai.json` in Dockyard's folder, in a file that only your user on this computer can read. On Windows it is encrypted with your Windows account as well. It doesn't go along with [sync](sync.md) and isn't in a [backup](backup.md), so you set it up once on each computer. **Remove** in Settings forgets it here. If you don't need the key any more, delete it at the provider too.
