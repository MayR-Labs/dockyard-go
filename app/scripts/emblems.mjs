// Makes src/shared/emblems.json: the icons that somebody can give a workspace. They are drawings of Lucide
// (ISC licence, in assets/emblems-LICENSE.txt), each as one path, so that Dockyard needs neither the
// package nor the network. Only after a change to the list below:
//
//   node scripts/emblems.mjs <folder of an unpacked lucide-react>
//
// A line is the name that Lucide has for it, and then the words that find it besides that name. The first is what it is called here.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LIST = {
  Work: `
briefcase: Briefcase, work job business office client
building-complex: Offices, company office work headquarters business
users: Team, people group staff colleagues hr community
user: Person, me personal private self account
id-card: ID card, hr people staff badge identity
handshake: Handshake, deal partner sales client agreement
target: Target, goal aim focus marketing leads
trophy: Trophy, win goal award success prize
presentation: Presentation, slides pitch meeting talk deck
chart-column: Bar chart, numbers report analytics data statistics
chart-line: Line chart, growth trend analytics report
chart-pie: Pie chart, share report analytics data
calendar-days: Calendar, schedule plan events dates
clipboard-list: Clipboard, tasks plan list admin operations
list-checks: Checklist, tasks to do plan done
kanban: Board, project tasks plan sprint management
folder: Folder, files project documents
archive: Archive, old box store documents
file-text: Document, paper file writing contract
printer: Printer, print paper office
inbox: Inbox, mail support incoming
clock: Clock, time hours shift
scale: Scales, law legal justice balance
gavel: Gavel, law legal court judge
landmark: Institution, bank government public museum
factory: Factory, industry production manufacturing
warehouse: Warehouse, stock storage logistics
truck: Truck, delivery transport logistics shipping
package: Parcel, delivery product shipping stock order
store: Shop, retail store sell market business
megaphone: Megaphone, marketing announce campaign ads promotion
rocket: Rocket, launch startup growth ship
lightbulb: Light bulb, idea ideas thinking inspiration`,
  Build: `
code: Code, developer programming engineering software build
terminal: Terminal, command shell developer engineering server
git-branch: Branch, git code developer version
bug: Bug, test fix quality developer
database: Database, data storage sql developer
server: Server, hosting infrastructure devops backend
cloud: Cloud, hosting weather online devops
cpu: Chip, hardware computer engineering processor ai
bot: Robot, ai assistant automation chat
brain: Brain, ai mind thinking psychology
network: Network, connections infrastructure system
globe: Globe, web internet site world international
monitor: Screen, computer desktop display
laptop: Laptop, computer notebook
smartphone: Phone, mobile app android iphone
wrench: Spanner, tools repair fix maintenance wrench
hammer: Hammer, build tools construction make
settings: Cog, settings gear system setup
plug: Plug, power integration connection electric
blocks: Blocks, parts modules build integration plugin
layers: Layers, stack levels design
box: Box, product 3d package
hard-hat: Hard hat, construction building site safety
shield: Shield, security safe protection privacy
lock: Lock, security private secret
key: Key, access password security`,
  Create: `
palette: Palette, design art colour color paint creative
brush: Brush, paint art design draw
pen-tool: Pen tool, design vector draw illustration
pencil: Pencil, write draw edit sketch
feather: Feather, writing author poetry light
ruler: Ruler, measure architecture design
scissors: Scissors, cut craft hair edit
camera: Camera, photo photography pictures
image: Picture, photo images gallery
video: Video, film record meeting youtube
clapperboard: Clapperboard, film movie video production cinema
film: Film, movie video cinema
mic: Microphone, podcast record voice audio singing
eighth-notes: Music, song sound audio note
headphones: Headphones, music listen audio support podcast
guitar: Guitar, music band instrument
piano: Piano, music keys instrument
drum: Drum, music band instrument
sparkles: Sparkles, magic new ai shine
wand: Wand, magic ai effects
shapes: Shapes, design forms objects
newspaper: Newspaper, news press journalism magazine blog
book-open: Open book, read writing study library story
notebook-pen: Notebook, notes journal diary writing
languages: Languages, translate translation language words`,
  Talk: `
message-circle: Message, chat talk social conversation
messages-square: Conversation, chat talk discussion forum community
mail: Mail, email letter post inbox
send: Paper plane, send message telegram
phone: Telephone, call contact support
at-sign: At sign, email address social
hash: Hash, channel slack number topic
radio: Broadcast, radio live podcast signal
rss: Feed, news blog reading
bell: Bell, notifications alerts reminder
life-buoy: Lifebuoy, help support customer rescue
headset: Headset, support customer service call
thumbs-up: Thumb up, like social approve good
share-2: Share, social media network
link: Link, web chain connection
bookmark: Bookmark, saved reading later
flag: Flag, goal country milestone important
pin: Pin, important keep fixed`,
  Learn: `
graduation-cap: Graduation cap, school study university education student course
school: School, study education teacher class
book: Book, read study library
library: Library, books read research shelf
backpack: Backpack, school travel student bag
microscope: Microscope, science research lab biology
flask-conical: Flask, science experiment chemistry lab test
atom: Atom, science physics research react
dna: DNA, science biology genetics health
telescope: Telescope, astronomy science research vision
calculator: Calculator, maths numbers accounting
sigma: Sigma, maths sum statistics
search: Magnifying glass, search research find seo
puzzle: Puzzle, problem game extension solve`,
  Money: `
wallet: Wallet, money finance personal spending
credit-card: Bank card, money pay payment credit subscription
banknote: Banknote, money cash pay salary naira dollar
coins: Coins, money savings finance cash
piggy-bank: Piggy bank, savings money budget
receipt: Receipt, bills expenses invoice accounting tax
hand-coins: Hand with coins, income donation charity fundraising pay
trending-up: Rising, growth stocks invest trading
bitcoin: Bitcoin, crypto currency money trading
shopping-cart: Shopping trolley, shop buy store groceries cart
shopping-bag: Shopping bag, shop buy fashion store
tag: Tag, price label sale
percent: Percent, discount sale rate tax
gem: Gem, jewellery luxury premium diamond`,
  Life: `
house: House, home family personal property
sofa: Sofa, home living furniture relax
bed: Bed, sleep hotel home rest
key-round: House key, property rent estate home
baby: Baby, child family kids parenting
heart: Heart, love family health favourite dating
face-slightly-smiling: Smile, happy fun personal mood
gift: Gift, present birthday party
cake: Cake, birthday party celebration bakery
party-popper: Party, celebration event birthday fun
church: Church, faith religion worship christian
mosque: Mosque, faith religion worship islam muslim ramadan
hand-heart: Care, charity volunteer kindness ngo
paw-print: Paw, pets animals dog cat vet
dog: Dog, pet animal
cat: Cat, pet animal
shirt: Shirt, clothes fashion laundry style
glasses: Glasses, read style study optician
umbrella: Umbrella, insurance weather rain
utensils: Knife and fork, food restaurant eat cooking dinner
chef-hat: Chef’s hat, cooking food recipes kitchen
coffee: Coffee, cafe break drink tea morning
pizza: Pizza, food eat
apple: Apple, fruit food health
wine: Wine, drink bar evening`,
  Health: `
stethoscope: Stethoscope, doctor medical health hospital clinic
hospital: Hospital, medical health clinic
pill: Pill, medicine pharmacy health
syringe: Syringe, medical vaccine health
activity: Pulse, health heart activity monitoring
dumbbell: Dumbbell, gym fitness exercise training sport
person-cycling: Cycling, bicycle bike sport exercise
footprints: Footprints, walk steps running
leaf: Leaf, nature green eco wellness
flower-2: Flower, garden wellness spa yoga`,
  Play: `
gamepad-2: Game controller, games gaming play
dices: Dice, games play chance board
joystick: Joystick, games arcade play
volleyball: Ball, sport volleyball team
medal: Medal, sport award win
swords: Swords, games battle fight
crown: Crown, king queen premium leader
ghost: Ghost, fun halloween snapchat
tv: Television, watch series streaming entertainment
popcorn: Popcorn, movies cinema watch
ticket: Ticket, events concert cinema booking
tent: Tent, camping outdoors holiday`,
  Places: `
plane: Aeroplane, travel flight trip holiday airport
car: Car, drive transport vehicle
bus: Bus, transport travel commute
train-front: Train, transport travel commute
ship: Ship, sea harbour cargo cruise boat
anchor: Anchor, sea harbour dock navy boat
sailboat: Sailing boat, sea sailing holiday
fuel: Fuel, petrol energy oil gas
map: Map, travel places route
map-pin: Place, location address local
compass: Compass, explore travel direction
luggage: Suitcase, travel trip holiday`,
  Nature: `
mountain: Mountain, hiking outdoors nature
tree-palm: Palm tree, holiday beach island vacation
trees: Trees, nature forest park
sprout: Sprout, plants farm agriculture growth garden
tractor: Tractor, farm agriculture
sun: Sun, day summer light weather
moon: Moon, night evening sleep
flame: Flame, fire hot urgent streak
droplet: Drop, water liquid
snowflake: Snowflake, winter cold weather`,
  Shapes: `
star: Star, favourite important best
zap: Lightning, energy power fast electricity
infinity: Infinity, endless forever meta
circle: Circle, round shape plain dot
square: Square, shape plain
triangle: Triangle, shape plain
hexagon: Hexagon, shape plain`,
};

const from = process.argv[2];
if (!from) throw new Error('Which folder is lucide-react in?');
const n = (x) => String(Math.round(Number(x) * 1000) / 1000);
const round = (x, y, rx, ry) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0`;
const AS = {
  path: (a) => a.d,
  line: (a) => `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`,
  circle: (a) => round(+a.cx, +a.cy, +a.r, +a.r),
  ellipse: (a) => round(+a.cx, +a.cy, +a.rx, +a.ry),
  polyline: (a) => `M${a.points.trim()}`,
  polygon: (a) => `M${a.points.trim()}Z`,
  rect: (a) => {
    const [x, y, w, h] = [a.x ?? 0, a.y ?? 0, a.width, a.height].map(Number);
    const r = Math.min(Number(a.rx ?? a.ry ?? 0), w / 2, h / 2);
    if (!r) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
    const turn = (dx, dy) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
    return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${turn(r, r)}v${n(h - 2 * r)}${turn(-r, r)}h${n(2 * r - w)}${turn(-r, -r)}v${n(2 * r - h)}${turn(r, -r)}Z`;
  },
};

const out = {};
for (const [group, lines] of Object.entries(LIST)) {
  for (const line of lines.trim().split('\n')) {
    const [, id, name, words] = /^([a-z0-9-]+): ([^,]+), (.+)$/.exec(line);
    if (out[id]) throw new Error(`${id} is there twice`);
    const file = pathToFileURL(path.resolve(from, `dist/esm/icons/${id}.mjs`)).href;
    const { __iconData } = await import(file);
    const d = __iconData.node.map(([kind, a]) => {
      // A dot is filled, but as a line around so small a circle it looks the same
      const dot = kind === 'circle' && Number(a.r) <= 1;
      if (Object.keys(a).some((k) => !['key', 'd', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'x2', 'y1', 'y2', 'points', ...(dot ? ['fill'] : [])].includes(k))) throw new Error(`${id} has more than lines`);
      // A path may start with a small m, which is from 0 0 only if it comes first
      return AS[kind](a).replace(/^m/, 'M0 0m');
    }).join('');
    out[id] = { name, group, words, d };
  }
}
fs.writeFileSync(path.join(import.meta.dirname, '../src/shared/emblems.json'), `{\n${Object.entries(out).map(([id, x]) => `  ${JSON.stringify(id)}: ${JSON.stringify(x)}`).join(',\n')}\n}\n`);
fs.copyFileSync(path.join(from, 'LICENSE'), path.join(import.meta.dirname, '../assets/emblems-LICENSE.txt'));
console.log(`${Object.keys(out).length} icons`);
