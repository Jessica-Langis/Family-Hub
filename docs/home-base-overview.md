# Home Base: what the app is, and the logic behind every tile

*Context for a usability review. It describes the app as it is built today (December 2026), from the code itself.*

---

## 1. What it is and who uses it

**Home Base** (the repo is still called "Family-Hub") is a family dashboard web app for one household in Chelan County, Washington.

**The household**
- **Mom** and **Dad**.
- **Tori (17)** and **Nova (11)**. Both girls wrestle, and tournament season drives a lot of the family's schedule.
- Two dogs and a cat. They appear in the illustrated scene but have no features of their own.

**Where it runs**
- **The main device is a 15" touchscreen kiosk** mounted by the front door and always on. People glance at it while coming and going, often from across the room (about 15 ft away), and tap it occasionally. Nobody uses a keyboard or mouse on it.
- **Phones and laptops** open the same site. On a phone the layouts collapse to one column, or one section at a time.

**Design principles that run through the whole app**
- **Rules, not AI.** Everything "smart" is plain rules that read the family's own data: the calendar, recipes, dinner plan, to-do list, wrestling details and so on. Nothing is predicted by a model.
- **Show what matters now.** The calendar is read for meaning: what's next, when to leave, what needs doing, what's coming up and what open time is worth enjoying. Routine things are listed but never shouted.
- **Nothing is entered twice.** Dates come from the shared family Google Calendar. The app only stores what the calendar doesn't have, such as weigh-in times, packing lists and dinner plans.
- **Guests can see the kiosk.** Private or nagging content stays off the screensaver: no chores, no "overdue" items, no description of the family's recent mood.
- **No scrolling on the kiosk.** On tablet and desktop screens each page fits the screen. Text scales to the size of its tile, and long lists end with "+N more" rather than scrolling. Phones scroll normally.

---

## 2. Technical shape (only what affects usability)

**Front end**
- React web app hosted on GitHub Pages.
- The open tab is kept in the URL (`#recipes`), so a refresh comes back to the same tab.
- Once a tab has been opened, it stays loaded, so switching back is instant.

**Back end**
- A Google Apps Script web app on top of one shared Google Sheet (many tabs) and the family Google Calendar.
- A second script serves the grocery list.

**Sign-in**
- Real Google Sign-In, enforced by the server, for an allow-list of family email addresses.
- Without a valid session, no data loads at all.
- Each device signs in once and keeps its session. Sessions live in a Sessions tab of the sheet. There is no "sign out this device" button yet; revoking one means deleting its row.

**Data refresh**
- Shared data reloads every 15 minutes, and again when the screen wakes after 15 minutes or more.
- The last good copy is cached, so the screen draws instantly after a reload.
- A failed load keeps the last good data instead of blanking the screen.
- Clock-driven text updates every minute: countdowns, "Now", and events dropping off once they're over.

**Weather**
- National Weather Service forecast, 7 days, refreshed every 30 minutes.

**Morning email ("Here's the Plan")**
- Sent at about 6 AM to a separate recipient list.
- Contains:
  - Today's and tomorrow's events, with each day's family reminders.
  - A quieter "This Week" section for days 3–7.
  - The weather.
  - Tonight's dinner.

---

## 3. Navigation and the always-visible chrome

### Bottom navigation
Four places and one **＋ Add** button, the same words on every screen:

| Place | Screens inside it | Holds |
|---|---|---|
| **Today** | one | Home. The page the kiosk normally shows. |
| **Week** | This week · Recipes · Tournaments | Seven days, each with its events and its dinner |
| **Lists** | To-dos · Shopping | What needs doing or buying |
| **Family** | Notes & votes · Outings · Watch · Wishlists | Things between people; no settings or records |

- **＋ Add** takes a grocery, to-do, dinner or note from any screen, preselecting the one that fits. A family vote, a wishlist idea and pasting into the Inbox are under "Something else".
- **⚙ Settings** (not a place): this device's appearance and neighborhood view; the household's Inbox and House file.
- Old `#` addresses still open the right screen.

The tile descriptions further down were written before this reorganization. Where they name "At A Glance", "And Stuff", Unwind, shortcut buttons or a separate tab, the table above says where it lives now.

### Top bar: the family scene (on every tab)
The top bar has no title, clock or text. It is a wide, animated, hand-painted picture of the family's house and street.

**What it shows**
- The house in the current season, with today's real sky: sun and moon positions, the real moon phase, sunrise and sunset colors, and stars at night.
- Today's weather: clouds, rain, snow, fog, wind and lightning, driven by the forecast.
- The Chelan-area mountains behind, neighbors' houses on both sides, and an elementary school down the street on wide screens.

**Characters and animation.** Nothing pauses; animation only rests when nobody can see it (browser tab hidden, or the screensaver covering the bar).
- **Family.** Mom, Dad, Tori and Nova each wear their own color. They stand outside by day and show in lit windows after dark.
- **Dogs.** Two dogs play in the front yard on a 4-minute irregular loop: sprinting, stopping, squaring off, and swapping who chases whom.
- **Cat.** The cat naps in a seasonal spot (the attic window in winter and at night). About every 75 seconds it gets up, stretches, walks a small circle and lies back down.
- **Other wildlife.** About once a minute by day a squirrel runs the fence and climbs the yard tree. A V of geese crosses about every 1.5 minutes by day. A shooting star streaks across clear nights about every 40 seconds.
- **Traffic.** Cars pass now and then, more slowly on snow.
- **Ambient motion.** Chimney smoke, twinkling holiday lights, swaying trees, drifting leaves and blossoms.

**"Calendar moments" drawn into the picture**
- Bins at the curb from Tuesday 5 PM until 5 AM Thursday (the garbage schedule below): the green garbage bin every week, with the blue recycling bin beside it on recycling weeks. Otherwise, both bins on a calendar garbage day.
- The truck loaded on tournament morning, and duffel bags by the door the night before.
- Balloons on the mailbox for a birthday.
- December: lights, wreath, and a twinkling Christmas tree in the window.
- Jack-o'-lanterns at Halloween, and a flag on July 4.

**"Lately" props.** The scene reads what the family has *actually done* recently (finished chores, past Sunday outings, past tournaments, dinners cooked, movie or game nights) and adds props to match:
- A team pennant on the porch.
- A grill going.
- Flower boxes and a broom.
- A bike or sled.
- A basketball hoop.

Nobody logs anything for this.

**Hidden tap shortcuts (unlabeled).** The bottom nav stays the main way around; these are extras.

| Tap | Opens |
|---|---|
| Truck | Wrestling prep when a tournament is close, otherwise Outings |
| Kitchen window | Tonight's recipe |
| Living-room window | The watch list |
| Christmas tree (December) | Wishlists |
| Bags by the door | Tournament prep |
| Mailbox or house | At a Glance |

The whole page's accent colors also shift slightly with the season and the time of day.

### Screensaver (kiosk only)
**When it appears**
- After 5 minutes with no taps.
- Only on screens wider than a phone.
- It fades in the full-screen version of the scene.

**Layout**
- **Top right:** a very large clock (about a fifth of the screen height) and the date. It's sized to read from about 15 ft on a 15" screen.
- **Everything else** sits in one band across the bottom, over the street:
  - **Left:** "TODAY", plus up to two "big picture" lines under it. Examples: "Tournament Saturday", "Happy Birthday!", a tournament's leave-by time, on Tuesday evenings (from 5 PM) "Garbage out tonight" or "Garbage and recycling out tonight", and all Wednesday "Garbage collection today" or "Garbage and recycling collection today".
  - **Middle:** what's left of today's events, up to 3, each with its time and person tag, then "+N more". An event drops off once it ends, or an hour after it starts if it has no end time. Once today is done, the band shows tomorrow's events, labeled "Nothing else today · Tomorrow".
  - **Right:** tonight's dinner, the short forecast with high and low, and the next sunrise or sunset.
- **Kept off on purpose:** chores, overdue tasks, reminders (except the bins line on Tuesday evenings and Wednesdays), and the family's "lately" description. Guests walking in can see this screen.

**Behavior**
- One tap anywhere closes it, and that tap is used up, so it never presses whatever was underneath.
- The text drifts a few pixels every 4 minutes to avoid screen burn-in.
- It always animates, even if the device has "reduce motion" turned on.

---

## 4. At A Glance (home)

**Layout.** On a kiosk or desktop there are two columns, sized to fit the screen with no scrolling:

| Main column (wide) | Side column (narrow) |
|---|---|
| Today | Tonight's Dinner |
| Quick Actions | Needs Attention |
| A Week at a Glance | Coming Up |
| | Bulletin Board |

On a phone it becomes one scrolling column, most important first.

**Tapping things.** Almost every event anywhere on the page can be tapped:
- **An event** opens a detail popup with title, date, time range and location.
- **A day's name** in the week strip opens a popup with everything on that day.

A broken tile shows "Something went wrong" with a Retry button, never a blank kiosk.

### Shared logic: how events are understood
Every calendar event (60 days ahead) is classified once, and every tile, the screensaver and the scene use the same answers, so they never disagree.

- **Person tag.** If the title names Tori, Nova, Mom or Dad ("Tori - Dentist"), the name is pulled out into a colored name tag and the rest becomes the title ("Dentist").
- **Kind,** detected from title keywords:
  - tournament
  - birthday
  - trip
  - performance (concert, recital, graduation…)
  - celebration
  - family time (movie night, BBQ…)
  - appointment (dentist, doctor, ortho, vet, haircut…)
  - outing (hike, lake, ski, museum…)
  - other
- **Tournament detection.** Anything with "wrestl" in the title except practice, plus words like "Districts", "Invitational" or "Regional Qualifier" when no other sport is named. Errands like "Pick up Tori from wrestling" never count.
- **Routine.** Anything that repeats in the window, or practice, garbage, lessons, classes, clubs, meetings, pickups or carpools. Routine items are listed quietly and never headlined. Tournaments, birthdays and trips are never routine.
- **Major.** Tournaments, birthdays, trips, performances and celebrations. These get emphasis.
- **Sports.** Sports keywords get a green accent, except errands ("Drive / Take / Pick up…").
- **Over.** A timed event is over at its end time (or start + 1 hour if it has none). An all-day event lasts the whole day.
- **Clash.** The same person with two overlapping timed events within the next 7 days.

### Tile: Today
Shows the date and today's weather. Then, from top to bottom:

**1. Occasion banner, only on special days:**
- "Happy Birthday, Nova!"
- Christmas, Christmas Eve, New Year's, Halloween and other US holidays.
- First day of each season.

**2. Headline: one sentence, picked by priority** (the first rule that applies wins):
1. Tournament today, not started: "Tournament day — leave by 7:15 AM".
2. Tournament in progress: "Wrestling tournament today".
3. Tournament finished and nothing else timed: "Tournament day complete".
4. A *major* event happening now: "Graduation is on now".
5. Next timed event within 3 hours: "Dentist in 45 minutes" or "Practice in two hours". Tappable.
6. Tournament tomorrow, after noon: "Tournament tomorrow — leave by 6:30 AM".
7. Three or more timed events left today (not in the evening): "A busy afternoon — three events remaining".
8. Otherwise the next event: "Dentist at 3:30 PM".
9. Evening with nothing left: "A quiet evening ahead", adding "— and tomorrow is wide open" if tomorrow has nothing.
10. Daytime with nothing left: "Nothing else on the calendar today" or "Today is wide open".

**3. Tournament card, today or tomorrow only.** It shows:
- The tournament name and leave time, with "~" when the time is estimated.
- Weigh-in time, who's driving, the venue and the day's forecast.
- A packing progress bar: "Packed 9 of 14".

**4. "Still today".** Today's remaining events, all-day ones first, then by time. An event in progress shows "Now"; major events are emphasized and routine ones muted.

**5. Focus lines, chosen by time of day:**
- **Early morning:** today's weather.
- **Morning:** a dinner prep reminder ("Start the slow cooker by 10 AM") and tasks due today.
- **Afternoon:** "After school:" with the next one or two events between 2 and 7 PM, plus tonight's dinner.
- **Evening and night:** a tomorrow preview. Tap it to open tomorrow.
- **Friday afternoon:** "This weekend: Sat — … · Sun — …".
- **Sunday:**
  - "This week:" with the tournament count and other notable events.
  - Today's planned adventure, if there is one.
- **One gentle "opportunity",** marked "Maybe ·", when there's room and it isn't tournament day. See the list below.

**6. Countdowns:** the next two major events within 21 days ("Nova's birthday in five days").

**Opportunities** are nice-to-haves, never obligations:
- **Open Sunday:** "Sunday looks open — and sunny" when the forecast is good enough for outdoors.
- **Movie night:** "A good evening for a family movie — four on the watch list". Applies 3–9 PM when the evening is free.
- **Free evening:** the next evening that looks free.
- **Free weekend:** "This weekend looks wide open".
- **Good weather:** clear skies on Saturday or Sunday, so consider an outing.
- **Errand on a trip day:** "Return library books — on the way to the tournament?"

### Tile: Quick Actions
Four buttons out of about ten candidates, ranked by score for the current moment. Each one jumps to the tab that does the job and opens the right dialog there.

| Button | When it can appear | How it ranks |
|---|---|---|
| Pick Dinner | No dinner planned, before 7:30 PM | Very high after noon |
| Plan Tomorrow's Dinner | Evening, tonight planned, tomorrow not | Medium |
| Tournament Prep | A tournament within 2 days | Very high unless everything is packed |
| Plan Sunday | Thursday–Saturday, when Sunday is open | High |
| Choose a Movie | Movie opportunity exists | Higher on Friday and Saturday |
| View Tomorrow | After 4 PM | Higher after 7 PM |
| Add Groceries | Always | Higher on Friday and weekends |
| Add a Task | Always | Higher in the morning |
| Post a Note | Always | Low |
| Start a Vote | No vote currently open | Higher on Friday and Saturday |

### Tile: A Week at a Glance
Seven columns starting today. Each day shows:
- The day name and date (tap it for a full-day popup).
- The forecast icon, high and low.
- The events:
  - The person's name tag on its own line in their color.
  - The title, with a medal icon for tournaments.
  - The start time, and a bold "Leave 6:30" for tournaments.
- That day's planned dinner and any Sunday outing plan.

**Styling rules**
- Weekends are lightly shaded.
- Major events stand out and routine ones are muted.
- Sports events get a green edge.
- A clash shows a warning icon.

**Empty days.** An empty Sunday says "Open — adventure?" Any other empty day shows a dash.

**Freshness indicator.** The header says "Updated 4:12 PM". If the calendar fails to load or the data is more than 2 hours old, it turns into an amber "Calendar not updating · last …".

### Tile: Tonight's Dinner
This tile reads the dinner plan, which is the same data as the Recipes tab's week planner. After 8 PM it switches to tomorrow's dinner.

**When dinner is planned**
- The recipe name with its category icon. Tap it to open the recipe.
- How it's cooked, total time, effort, and "Family favorite" if it is one.
- Prep reminders:
  - "Start the slow cooker by 10 AM". Shown for slow-cooker recipes of 2 hours or more, worked back from a 6 PM dinner; it turns urgent 90 minutes before.
  - "Thaw for tomorrow's …". Shown after 2 PM.
  - "Tomorrow's … is a slow-cooker day". Shown after 6 PM.
- Buttons: View Recipe, Change, and Clear (for "eating out").

**When dinner isn't planned**
- **A hint about the evening:**
  - A busy evening (something starts 3–7:30 PM): "Busy evening — practice at 5. Something quick?"
  - An open afternoon: "room for something slower".
- **Two one-tap suggestions,** chosen like this:
  - Only dinner-type recipes that have been tested.
  - Only recipes that can still be ready by about 6:45 PM.
  - Quick ones (40 minutes or less) on a busy night.
  - Family favorites first.
  - The picks rotate daily.
- **Buttons:**
  - Pick a Recipe: opens a searchable picker.
  - Spin: Recipe Roulette, a slot-machine reel.
  - Eating Out.

### Tile: Needs Attention
At most three items, most urgent first. Each opens the place where it's handled. If there are none, it says "All caught up". Items marked "soft" are worded as suggestions.

Candidates, with their urgency score (0–100):

| Item | Score |
|---|---|
| Tournament packing incomplete, within 2 days ("Wenatchee tournament: packed 9 of 14") | 92 today, 80 tomorrow, 58 two days out |
| Dinner prep reminders | 85 when urgent, 55 otherwise |
| Bins out tonight, every Tuesday: "Garbage out tonight", or "Garbage and recycling out tonight" on recycling weeks (see below). On other days, a garbage event on the calendar: "Bins to the curb" (that day, or the evening before). Never both for the same night. | 78 in the evening, 60 otherwise |
| Collection day, every Wednesday: "Garbage collection today", or "Garbage and recycling collection today". Informational; replaces a calendar garbage reminder that day. | 25 |
| No leave time set for a tournament this week | 75 within a day, 48 otherwise |
| Same person double-booked | 72 today, 52 later |
| Overdue tasks | 70 |
| Tasks due today ("A busy day — fit it in early") | 62 in the evening, 50 otherwise |
| A task due on an upcoming tournament or travel day ("maybe do it sooner") | 45 |
| For a planned dinner: "check for chicken, cream, mushrooms". Never says something is missing, since the app can't see the pantry. Notes what's already on the grocery list. Before 2 PM it covers tonight's dinner, after that tomorrow's. Soft. | 40–44 |
| Trip within 5 days: "time to start getting ready" | 40 |
| Birthday within 10 days, with how many ideas are on that person's wishlist | 30–66, rising as it gets closer |

**Garbage and recycling schedule** (`src/family/collection.js`). Worked out from the date, not the calendar: garbage every Tuesday night; recycling every other Tuesday night, in step with Dec 22, 2026 (so Dec 22, Jan 5, Jan 19…). Uses the device's local date, so clock changes don't shift it. The scene's bins follow the same nights: out from Tuesday 5 PM, all of Wednesday, gone at 5 AM Thursday. The reminder shows in three places, all from the same rule: Needs Attention all day Tuesday and Wednesday, the screensaver from 5 PM Tuesday through Wednesday, and the Sunday digest ("The week ahead" in Planning) as "Garbage and recycling: Tuesday night". To change the night or the recycling week, edit `COLLECTION` in that file.
| Thursday–Saturday: "Sunday has no plan yet". Soft. | 22 |

### Tile: Coming Up
Up to 8 significant future things, sorted by date. Each row has a kind icon, the person tag, the title, and a countdown such as "in 5 days · Sat".

**What's included**
- Non-routine calendar events, each title only once.
- Sunday outing plans within 30 days.
- US holidays within 45 days.

**What's left out:** practices and other routine items, which stay in the week strip.

### Tile: Bulletin Board
The family's fridge door. Not a chat: no replies, no notifications.

**Notes**
- Each note has an optional type: Note, Question, Announcement, Suggestion or Something Good.
- Notes can be pinned (they go on top) and edited.
- A note can have an "until" date, after which it disappears on its own. It can also be dismissed by hand; it stays in the sheet but leaves the board.

**Family votes**
- A question with two to four choices.
- Each person taps their choice. The device remembers who last voted on it.
- Someone closes the vote when it's decided.

---

## 5. Recipes
**Layout**
- **Left:** the recipe library.
- **Right:** the open recipe, or, when no recipe is open, **This Week's** dinner planner.
- **Phones:** one pane at a time.

### Library
**Data.** Recipes live in the MealIdeas sheet. Fields:
- Name and category: the role in a meal, such as Main Dish, Soup or Dessert, each with an icon.
- Main ingredient and description.
- Total time, method (Crockpot, Oven…) and effort (Weeknight, Weekend project…).
- Meal-prep friendly (yes/no), servings, and tested/untested status.
- "Family favorite" and "contains" (allergens and dislikes such as Dairy or Gluten).
- The recipe itself: either a link or the full text.

**Filters**
- Search box.
- Category chips (shortened on phones).
- One-tap toggles: Family favorites, Meal prep, and Quick (45 minutes or less).
- **"More filters"** popup:
  - Ingredients (multi-select from every ingredient found in the recipes).
  - Effort and method.
  - "Leave out" allergens.

  Results update live, and the active filters show as removable chips.

**Ingredient matching.** It knows that "chicken broth" is not chicken and "peanut butter" is not butter. Salt, pepper and water are ignored.

### Recipe view
- The recipe text is formatted automatically into an ingredient list, numbered steps and notes. Links are clickable.
- While cooking, ingredients and steps can be tapped to check them off. The checks reset when the recipe closes.
- The screen stays awake while a recipe is open.
- Buttons: Plan (for a day this week), Edit and Delete.

### This Week planner
- Seven days from today, with ‹ › to step a week at a time.
- Each day shows its dinner. Tap it to open the recipe.
- Per-day buttons: Pick (from the library), Spin (Recipe Roulette for that day) and Clear.

### Recipe Roulette
- A slot-machine reel that slows to a random pick.
- Three toggles narrow the reel, remembered per device: favorites only, skip untested, under 45 minutes.
- From a result you can open it, spin again, or "make it [day]'s dinner".

All of these write to one dinner plan, which At a Glance, the screensaver and the morning email all read.

---

## 6. And Stuff
Three columns side by side on wide screens. On a phone, one at a time, picked from a switcher; the device remembers the last one.

### Household (the to-do list)
**Adding a task.** Type it and press Enter; nothing else is required. Open a task to add more:
- Who, and a due date.
- A repeat: daily, weekdays, weekends, a particular weekday, weekly, every 2 weeks, monthly, quarterly or yearly.
- A season: Spring, Summer, Fall or Winter.
- A category, filled in automatically from the words in the name: cleaning, yardwork, vehicle, pet care…
- Subtasks (a step checklist).
- A "scene" effect: what finishing it shows in the header picture, such as fresh-mowed lawn, a tidy garage or a cleared driveway.

**Automatic groups**
- **Due Soon:**
  - Overdue tasks.
  - Tasks due within 3 days.
  - A repeating task due today or tomorrow, or missed yesterday.
  - A seasonal job that's in season and not yet done this season.
- **Upcoming:** dated further out.
- **Someday:** no date and no repeat, such as projects and ideas.
- **Recurring:** repeating tasks between turns, and seasonal tasks waiting for their season.
- **Completed:** finished one-off tasks, newest first.

**How repeats work**
- Checking off a repeating task just records when it was done; the next turn starts on its own.
- Checking it off the evening before counts for the next day.

**Who filter.** The list can be narrowed to one person, or to "Anyone" (unassigned tasks).

### Shopping
**Adding items**
- Type an item and press Enter. "2 milk" sets the quantity too.
- Items file themselves automatically under Groceries, Home & Hardware, Household Essentials, Pets or Other.
- Tap an item to fix its category or add a quantity, note or store. Common stores are suggested: Costco, Walmart, Safeway, Home Depot…

**Buying**
- Tick items off as they're bought.
- **"Clear bought"** removes the ticked items. They stay under **Recently bought** (last 30 days) for a quick re-add.
- **Shopping mode:** a big-button, one-tap list for use in the store.

**From recipes**
- Pulls the ingredients from planned dinners, or from any recipe.
- Combines amounts across recipes, so 1 cup plus 2 cups becomes 3 cups.
- You pick what you actually need; nothing is assumed missing.

**Shared list.** It's the same list the grocery script already uses, so anything that added to it before still works.

### Unwind ("what sounds fun tonight?")
**Tonight's Pick: one suggestion that fits the evening**
- **Candidates, best first:**
  1. Continue a series you're watching.
  2. A movie from the watch list, favored on longer or weekend evenings.
  3. A "Beyond the Screen" activity that suits the season, weather and time. No backyard fire in the rain or below 20°F, and the Christmas light drive only after dark.
  4. Starting a new series.
- **Free time.** Estimated from today's calendar between 5 and 9:45 PM.
- **Taste.** Ratings use the family's taste weighting: gripping, atmospheric and clever score highest.
- **What's held back:** anything done in the last 10 days, rated "Not for us", or skipped in the last 2 days.
- **Buttons:** Something Else, Movie Instead, Surprise Us, and "Let's…". "Let's…" makes it tonight's plan, and the house in the header gets the popcorn out.
- **Evening headline**, for example "A relaxed Friday evening" or "A busy Tuesday — about 1 hour free".

**Other sections**
- **Now Watching:** series in progress with +1 episode, pause and finish.
- **Watchlist:**
  - Searchable and filterable.
  - Each item records:
    - Streaming service.
    - Mood tags: Gripping, Twisted, Clever, Atmospheric, Funny, Adventure, Comfort, Mind-bending, Lighthearted.
    - Audience: Whole family, Adults or Kids.
    - Content flags: nudity, sexual content, graphic violence, language, scary. If nobody has checked, it says "Content not checked yet".
    - Status: Want to Watch, Watching, Paused, Finished, Abandoned, Awaiting Release, Awaiting Another Season.
    - Family rating: Loved It, Pretty Good, Mixed Opinions, Not for Us.
- **Coming Soon:** unreleased movies and next seasons.
- **Beyond the Screen:** 16 starter low-effort activities plus the family's own. Examples: Italian soda night, family trivia, backyard fire, hot chocolate night, puzzle. Each tracks when it was last done, whether it's a favorite, and its rating.
- **Family Favorites:** what the family loved.
- **Votes** use the same family voting as the Bulletin Board.

---

## 7. Outings
### Sundays (left)
The idea is to protect Sundays for family time.

- **The next dozen Sundays,** read from the calendar.
- **Taken Sundays:** one with a wrestling event shows as taken.
- **Open Sundays** each get one suggestion from the adventure list:
  - In season for that date.
  - Within a 90-minute drive (places with no drive time still count).
  - Places nobody's been to yet first.
  - Sundays take turns through the list, so they don't all suggest the same place.
  - A place already planned for another Sunday is skipped.
  - A shuffle moves one Sunday to the next suggestion.
- **"Plan it"** saves the plan. It then appears in the week strip, Coming Up and At a Glance's Sunday focus line.

### Adventures (right)
**What each place records**
- Name and type: hike, paddling spot, picnic place…
- Drive time and best season.
- A "Been there" check.
- Notes, who added it, and a map search link that opens directions.

**Adding places**
- Anyone can add one.
- An "Add starter ideas" button loads well-known Chelan County spots, with drive times left blank for the family to fill in.

---

## 8. Wishlists
- **A 2×2 grid:** Tori, Nova, Mom and Dad, each tile in that person's color.
- **Lists:** simple open-ended lists with add, edit and delete.
- **Birthday link:** At a Glance's birthday reminder says how many ideas are on the birthday person's list.
- **Background:** this tab replaced the kids' old individual tabs, which they rarely opened.

---

## 9. Wrestling
**Layout**
- **Left:** every tournament on the family calendar for the next five months.
- **Right:** the one selected. That's the next tournament until someone taps another.

**Data sources**
- Dates, times and places come from the calendar.
- Everything else is stored in the hub.

**What's shown for a tournament**
- **Who's wrestling.** The kids picked on the board; otherwise the kid named in the calendar title; otherwise both.
- **Weigh-in time, start time and drive time.**
- **Leave by:**
  - A time someone set, or
  - Estimated from the drive time: weigh-in (or the calendar start) minus the drive, minus a 15-minute cushion.
  - Estimates are marked with "~".
- **Who's driving and who's bringing snacks,** plus notes and a map link.
- **Checklists.** Check marks start fresh for every tournament.
  - **Family list:** prep, food, packing and locking up the house. It's built per trip from a set for the trip type (day trip, hotel or trailer) or copied from the last trip's list.
  - **Each wrestler's own list,** which stays the same from trip to trip. "Add the usual list" starts it with singlet, headgear, wrestling shoes, warm-ups, water bottle, snacks, towel and a change of clothes.
  - **Suggestions** come from everything that has ever been on the family's lists, so a list can be built in a few taps.

**Where tournaments show up elsewhere.** Packing progress and the leave time appear on:
- At a Glance: the Today tournament card, Needs Attention, the week strip and Quick Actions.
- The screensaver.
- The header scene: the loaded truck, and bags by the door the night before.

---

## 10. Cross-app behaviors worth knowing
- **"Go to and open."** Quick actions, Needs Attention items and scene hotspots switch tabs *and* open the specific dialog, such as add a task, pick dinner for a date, open a recipe, or tournament prep.
- **Person colors.** Tori, Nova, Mom and Dad each have a color. It's used for name tags, wishlists and the clothes in the scene.
- **One shared reading of the data.** At a Glance, the screensaver, the header scene and the email follow the same rules, so they always agree.
- **Preview switches** let the developer view any time, season or weather: `?now=`, `?weather=`, `?saver=1` and so on.

---

## 11. Things the family decided against (so they aren't re-suggested)
- **Kiosk sleep or dim schedule, and a photo slideshow when idle.** Not wanted; the animated scene and screensaver fill that role.
- **Chat or replies on the Bulletin Board,** and push notifications.
- **Separate per-kid pages.** Replaced by the Wishlists tab because the kids didn't use them.
- **Chores on At a Glance's calendar views.** Chores appear only through Needs Attention and focus lines, and never on the screensaver.
- **Reading lists.** Removed from the app; the sheet tab is kept.

---

## 12. Suggested questions for a usability review
1. **Glanceability at 15 ft.** Does At a Glance answer "what's next, when do we leave, what's for dinner" within a second or two? Does the two-column layout put the right things first?
2. **Information density.** At a Glance has 7 tiles. Is that the right amount for a kiosk, or does it compete for attention?
3. **Rule transparency.** Will the family trust and understand why something appears in Needs Attention, Quick Actions or a focus line? Should items say why they're there?
4. **Hidden shortcuts.** The scene's unlabeled tap targets are discoverable only by accident. Is that charming, or confusing?
5. **Phone vs. kiosk.** Are the add and edit flows (tasks, shopping, recipes, packing) comfortable on a touchscreen and on a phone?
6. **Teen and preteen use.** What would make Tori (17) and Nova (11) actually use it? Wishlists, packing lists, votes, the watch list?
7. **Privacy at the front door.** Anything visible on the kiosk that a guest shouldn't see?


---

## 13. The living world revamp (13 Dec 2026)

This section supersedes the Almanac description in sections 3 and 4 for the look, the top bar, At A Glance and the screensaver. The tiles' logic described earlier (Today, Needs Attention, Coming Up, Dinner, Bulletin) is unchanged and now lives in the Planning sheet. Status and limits are in `CURRENT_STATUS.md`.

**Architecture.** `scene/environment.js` (shared state and palettes) → `scene/world/` (`LivingWorld.jsx` renders; `director.js` decides; `property.js` is the place; `assets.jsx`, `props.jsx`, `Backdrop.jsx`, `iso.jsx` are the drawing parts; `useWorld.js` joins it to the app) → `pages/Glance/` and `components/Screensaver/`. The household rules are in `family/intelligence.js` and are the only place the week's character and preparation steps are worked out.

**New data (additive).** Hub tables `Inbox` (Title, Kind, Source, Link, Received, Status, Routed To, Summary) and `Reference` (Title, Category, Room, Details, Model, Serial, Replacement Part, Link, Purchased, Warranty Until, Maintenance, Updated). Local to a device: `hb-appearance`, `hb-motion`, `hb-priority-day`, `out_view`, `as_section`. No Gmail or account access; nothing is sent anywhere.

**Replacing the provisional property.** Everything that is "your house" is in `src/scene/world/property.js`: footprints and heights of the house, garage, porch, driveway, street, neighbors, tree positions, fences, and the named slots where belongings sit. Change the numbers to match your lot (a grid unit is one tile; heights are pixels), reload with `?perspective=property` and adjust. To change how something is drawn (roof shape, windows, siding), edit the matching component in `assets.jsx`; colors come from the palette variables in `environment.js`'s `worldPalette()`, not from the drawing. To add a belonging: draw it in `props.jsx`, add a rule in `director.js`, add its name to `PROP_NAMES`. Cameras for the three views are the boxes at the top of `LivingWorld.jsx`.

**Manual configuration.** Deploy the updated `chores_gas_script.gs` (two table entries) before using the Inbox or Reference. Nothing else.

**Deferred.** Photo-based property art; real-kiosk performance measurement; reading PDFs and photos (needs OCR); coordinated multi-dish cooking; Adventure Radius; hiding a person's own wishlist from themselves.
