# One calm app: the redesign of December 2026

Mo asked on 2026-12-25 for a top-tier look: "clean, calm and polished enough to
sit next to Apple Podcasts and Apple Books". This document says what is wrong
today, what the app becomes, and in which order it is built. The mockup Mo liked
is the starting point (the canvas "Apple Podcasts look mockup"). The sizes come
from Mo's own recordings of Apple Podcasts on the iPhone Duo, measured frame by
frame. Sizes are given as they look on Mo's phone, which has text one step
larger. In code they are divided by 1.118, because React Native grows them
again.

The rules for look, Duo and work are Mo's message; the newest words of Mo that
no other document has are at the end of this one.

## 1. What separates the app from Apple's today

Found in 856 pictures of 74 pages in every position of the Duo, in light and
dark. Ranked by how much it hurts times how often Mo sees it.

1. **Two apps in one.** Podcasts has a tab bar, Books has none. Podcasts is a
   page that slides over Books. Each half has its own mini player, in another
   place and another shape. "Home" exists twice.
2. **Grey on grey.** The reader's "Night" theme paints the whole app blue-grey
   (`#212529`), with grey cards on it. Most small grey words miss 4.5 to 1.
3. **The open phone shows the same thing, only bigger.** Buttons 690 pt wide,
   lines of text 750 pt long, a show's picture alone in the middle of a wide
   band of colour, a player that uses two thirds of the glass.
4. **Everything is bold.** Titles, rows, captions and buttons all weigh the
   same, in 18 sizes, so nothing leads the eye.
5. **The show page has hard edges.** A square picture stands in a band of an
   averaged colour that is often the wrong hue, and the list below is a grey
   page that starts with a hard line.
6. **Books' tiles are the busiest thing in the app.** Two crossed covers, two
   floating dark buttons, a mark, a bar and up to five lines of words each.
7. **The episode page has eight buttons before its first sentence**, and the
   notes stand in a box.
8. **The player's picture is small and its parts are spread out**, with a white
   "Skip ad" pill louder than play.
9. **Home and New say the same things twice.** Home has up to 14 shelves and 19
   coloured tiles, most of them also on New.
10. **Six designs for an episode in a list**, three looks for a swipe, and a
    long press that starts selecting instead of opening the menu.
11. **Settings live in two places that do not know each other**, in three
    styles, with a paragraph under nearly every switch and 33 chips on one page.
12. **The reader's bar is a column of eight purple icons**, most of which are
    used once a week. The speed sheet has 28 round buttons.
13. **Bugs seen on the way:** the reader goes back to the chapter's first page
    with every fold, the tab bar sometimes stands 24 pt too far right after
    unfolding, in the left half of Split View pages leave room on the wrong
    side, a half folded player has its controls cut off, five pages are blank
    until they are loaded, and a failed read leaves Books' Home empty without a
    word.

## 2. The direction

**One app, black and quiet.** Content first. iOS draws the bars. One purple for
what can be tapped. A cover's colour only where one thing is the subject: a
show, a book, the two players and the big cards. On the open phone the list
stays at the right, and what it belongs to, or what was opened from it, stands
at the left.

Seven rules carry it:

1. **One tab bar for the whole app.** Home, New, Library and Search belong to
   both halves. The switch "Books | Podcasts" under the title changes what they
   show, in place. It never stands in the title's row: iOS's bar lies over that
   row and keeps every tap. One mini player, in the tab bar, for whatever was
   played last.
2. **The app has its own colours, the reader has the reader's.** The app is
   Apple's black or white, or one of the themes under Appearance. "Day",
   "Night", "Sepia" and Mo's own reading themes colour the reading page and its
   sheets, as in Apple Books.
3. **Three weights of attention.** The one main action is a filled pill. Other
   actions are quiet circles. Everything else is in the "…" menu.
4. **Bold is for page titles.** Headings and row titles are semibold, all else
   is regular. Thirteen text styles, no others.
5. **No boxes around content.** Space and alignment group things. Boxes are for
   settings and for one kind of note.
6. **One row, one menu.** Every episode row, wherever it stands, has the same
   swipes, the same long press and the same "…" menu, and the swipes are the
   menu's first two items.
7. **Two panes meet at the fold.** Nothing is ever laid across it that a finger
   has to hit.

## 3. Colour

| Role                                         | Dark                                             | Light                                 |
| -------------------------------------------- | ------------------------------------------------ | ------------------------------------- |
| Page                                         | `#000000`                                        | `#FFFFFF`                             |
| Page of settings and sheets with groups      | `#000000` (a sheet: `#1C1C1E`)                   | `#F2F2F7`                             |
| Card, group, search field                    | `#1C1C1E` (in a sheet: `#2C2C2E`)                | `#FFFFFF` on grey, `#F2F2F7` on white |
| Small pill, quiet round button               | `#2C2C2E`                                        | `#EBEBEF`                             |
| Line                                         | `#2B2B2B`                                        | `#E3E3E5`                             |
| Words                                        | `#FFFFFF`                                        | `#000000`                             |
| Quiet words                                  | `#8E8E93` on black and cards, `#A1A1A6` on pills | `#6C6C70`, `#636366` on pills         |
| Purple for words and symbols                 | `#B57BFF`                                        | `#7223D8`                             |
| Purple of the filled pill, white words on it | `#8E4BEA`                                        | `#7223D8`                             |
| Amber, only for ads                          | `#FFD166`                                        | `#8A5A00`                             |
| Red, only for deleting                       | `#FF6961`                                        | `#C4281C`                             |

Every pair of words and ground has at least 4.5 to 1, large words at least 3
to 1. A test holds this for all themes.

**On a coloured page** everything quiet is the page's own colour with the same
step added to red, green and blue: card +24, line +43, pill +45, quiet words
+141, the line of facts +152, quiet things in the player +115, the date on a big
card +138. A big card is livelier than a page: where words could not be read on
it, the quiet ones take a larger step and the pill a smaller one, so on a teal
card it is only +14. Black is just the case where the page is 0, 0, 0. So one
row can be drawn on a black page and on a show's page by the same code: a `Tone`
says what the ground is, and hands the row its ink, quiet, line and pill.

**The colour of a page from its cover** is the cover's main hue, not its
average. The picture is shrunk to 48 x 48, pixels with some colour are counted
by hue, the outer edge counts twice, and the strongest 30 degrees give the hue.
The page is dark (OKLab lightness at most .30, chroma at most .125), a card
livelier (at most .46 and .20). A cover without colour gives `#303030`. The
averages saved in the library stay as they are; the new colour is kept in a
small file of its own and measured again when it is missing.

**iOS's bars over a coloured page** are dark in a light theme too: a page that
is all in a cover's colour, as a book's page, says so while it is in front, and
the tabs, the strip, the mini player and the bar's buttons follow
(`apple-look/UnderBars.tsx`).

## 4. Type

System font. Written sizes are the seen sizes divided by 1.118.

| Style        | Seen size, weight                     | Where                                    |
| ------------ | ------------------------------------- | ---------------------------------------- |
| `pageTitle`  | 30 bold (36 upright and on an iPhone) | titles of tabs and lists                 |
| `headline`   | 24 regular                            | featured show on New                     |
| `heading`    | 22 semibold                           | shelves, "Episodes", names in the player |
| `rowTitle`   | 19 semibold                           | rows, big pills, bar titles              |
| `body`       | 19 regular                            | running text, settings rows, menus       |
| `queueTitle` | 18 regular                            | Up Next rows                             |
| `cardTitle`  | 17 semibold                           | big cards                                |
| `second`     | 17 regular                            | a row's text, the line under a heading   |
| `pill`       | 15 semibold                           | small pills                              |
| `coverName`  | 15 medium                             | first line under a cover                 |
| `caption`    | 15 regular                            | second line under a cover                |
| `time`       | 14 medium                             | times in the player                      |
| `date`       | 13 semibold                           | date lines                               |

Headings use title case everywhere, also in Books and in settings. No word is in
all capitals. An alert's title does too and says in one form what went wrong:
"The Setting Couldn't Be Saved", "The Episode Didn't Start".

**A page's title** stands in the row of the bar's buttons, at the page's own
side. Beside a strip the page draws it (`PageTitle`), because iOS would put its
own at the window's edge: it leaves with the page and no small title takes its
place. With the bars at the top and bottom it is iOS's large title, and a page
behind a heading has a small one in the middle of the bar. A heading with
nothing under it yet has no chevron and leads nowhere.

**At iOS's accessibility sizes** (above 1.5 times its normal size) a row's
symbol and chevron grow with its words, the title of a row in an order (Up Next,
own playlists) may have three lines, and a title over one half of the open phone
gets smaller before it is cut off.

## 5. Space, shape, motion

- **Sides:** 20 (16 on a small iPhone), 36 on the open phone, always beside what
  iOS keeps for the strip. Text ends there. Sideways rows run on under the
  strip.
- **Between shelves** 40, under a heading 13, under a cover 9, between rows of a
  grid 20, between tiles 12 (16 on the open phone).
- **Corners:** covers 6, big cards and category tiles 14, the picture in a
  player 10, row pictures 5, notes 12, settings groups 26, pills and fields
  full. What stands inside something rounded has the outer radius less the gap.
- **Covers** have no shadow and no frame on shelves. One soft shadow
  (`0 2px 16px` black 15 %) under a cover that stands alone.
- **Buttons:** big pill 48 high, circles 48, small pill 29 high with a touch
  area of 44. Nothing that can be tapped is smaller than 44.
- **A choice between a few words** (Books | Podcasts, 7 Days | 30 Days): a
  capsule 44 high, from the content's left edge, at most 403.5 wide, which is
  what half of the open phone has between its sides. In a sheet it is as wide as
  the groups under it (`fill`). The chosen part stands 4 inside it in iOS's own
  tone, `#636366` on black, white with a small shadow in the light, and the same
  step on a coloured page. Its word is semibold in full ink, the others are
  regular and quiet (`choiceOn`).
- **Symbols:** Apple's own (SF Symbols), in the weight of the words beside them.
- **Motion:** iOS's push, sheet and zoom as they are. A press dims a button and
  does nothing to a cover or a row, because the page answers at once. Panels in
  the player change in 0.33 s and can be turned round half way. Loading shapes
  stand still and fade out. Reduce Motion turns every move into a short fade.

## 6. The iPhone Duo

One layout that grows with the room. The only questions asked are: how much room
is there, and is there a fold in it.

| Position                       | Columns                                                                                              | Bars                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Closed (466 x 678)             | one                                                                                                  | in the strip at the side                   |
| Closed on its side (678 x 466) | one                                                                                                  | in the strip                               |
| Open (951 x 669)               | two halves that meet at x 475.5                                                                      | in the strip                               |
| Open upright (669 x 951)       | one, grids with more columns                                                                         | top and bottom                             |
| Half folded                    | as open; a wider gap between two covers lies on the fold, the player's halves lie above and below it | as open                                    |
| Split View (about 470 x 669)   | one, as closed                                                                                       | in the strip, at the left in the left half |

**The rule of the open phone: the list stays at the right.** The left half shows
what the list belongs to, or what was opened from it:

- a show at the left, its episodes at the right; a tapped episode takes the
  show's place, the list does not move, Back brings the show back;
- the links of Podcasts' Library at the left, the chosen list at the right;
- Up Next, Latest, Saved, Downloaded, History, Bookmarks and playlists at the
  right, the chosen episode at the left;
- a book's cover and buttons at the left, what it is about at the right;
- a player's controls at the right, its picture at the left, and Up Next,
  chapters or transcript take the picture's place.

Each of these is a real page of its own, so closing the phone simply shows that
page alone, and Back does the same in every position. Home, New, Search,
settings and Books' Library keep one column. Buttons, fields and menus never lie
on the fold.

**Grids:** shows 2 closed, 4 open, 3 upright; books 3 closed, 6 open, 4 upright.
Half folded the covers at the left start under the page's heading as always, and
the gap between two of them that lies on the fold is wider.

## 7. The pages

### 7.1 Podcasts

**New** (the first page). Switch. "Latest Episodes ›" as a grid of covers with
the date, the length and the title under them (the cover says whose it is),
played ones dimmed; holding one shows a preview and the menu. The line with the
date ends with a small round play button, with a ring once the episode was
started. Nothing stands on a cover, in either half of the app: covers print
their publisher in that corner. Then the featured shows with their whole covers,
Top Shows, Trending Episodes, For You, Top in your categories, Categories. This
is the only page with charts.

**Home.** Switch. "Up Next ›" first, because Mo picks the next episode every day
and the newest ones are on New: one line ("7 ready · 6h 42m") with "Fill for My
Ride" at its end, then the queue's first nine episodes in its own order as big
cards in the cover's colour. Where the page is wide enough the line stands at
the end of the heading's row. On a phone on its side the cards lie, 340 by 152
with the cover of 120 at the left, so that a title and its pill are over the
mini player. A show's cover is whole and stands in the middle, an episode's own
picture runs from edge to edge. "Continue Playing ›" as rows with cover, title
and a pill that shows how far it is, without what the cards show already. "Your
Top Shows ›". "You Might Like ›". While nothing is queued the cards are the
"Latest Episodes ›". Without a connection "On Your Phone" comes first. The
charts and the category tiles leave Home; they are on New, the tiles also on
Search.

**Library.** The links as plain rows with purple symbols and a count: Shows,
Saved, Downloaded, Latest Episodes, Up Next, History, Bookmarks. Then the
heading "Playlists" with a round "+" at its end, which makes a new one, and the
playlists as links of the same kind. Two columns of capsules when the phone is
upright. Then "Recently Updated". Open: links at the left, the updated shows or
the chosen list at the right. "Recently Updated" is a heading of 22 there too,
where "Episodes" stands on a show's page. A chosen list is a page of its own and
has a title of 30.

**Search.** One field ("Search Podcasts", in Books "Search Books", the same
words in every position), the switch, the category tiles. While typing: Podcasts
| Transcripts. "Podcasts" has the shows, the best episodes of Mo's own shows
first, then all episodes. Open: shows at the left, episodes at the right. The
title and the field begin and end where the page does, beside a strip of buttons
too.

**Show.** The whole page in the cover's colour. The picture runs from edge to
edge and melts into it. White pill "Latest Episode" or "Resume" and one round
button. Two lines about it with MORE as "More". One line of facts, whose
publisher is a link. The note "Ads skip by themselves on this show". Then
"Episodes ›" with the field "Search episodes and transcripts" and the rows. The
show's name is not repeated under its cover; VoiceOver reads it, and it is
written when there is no cover. Filter and sort stay in the bar, the rest is in
"…". On a phone on its side the whole cover stands at the left, and the name,
the buttons and the words at its right. In the left half of Split View the
picture starts beside the strip of buttons, which would lie on the name in it.
Show Settings on the open phone: the show stays at the left, and the settings
take the list's place.

**Publisher** (new, Mo's wish). The name as the page's title, in as many lines
as it needs, how many shows, the shows Mo follows, and the others.

**Episode.** Black page. Cover, date, title, the show as a link, a purple pill
with the time that is left, and three circles: download, save, Up Next. Share
and "…" in the bar. A line stands under the buttons only while something happens
or after it went wrong ("12 of 49 MB", "Transcribing 40%"); at rest the notes
follow the buttons. The notes as plain text. Then Chapters, Ads in This Episode
("3 ads · Found on your Mac"), Bookmarks, Hosts and Guests, Transcript,
Information, each only when there is something. The size, and that there are no
ads or no transcript, stand under Information. An ad begins with who it is for
("Claude"), which the phone takes from the ad's own words when its finder gave
no name; where nothing is sure it says "Ad". The purple pill is free as soon as
the page opens: the cover gives way to a long title (`episodeTop`), and on a
phone on its side it stands at the left of the words. While the open phone is
half folded and upright the picture of a show and of an episode stands over the
fold, and the buttons and words lie under it.

**Up Next and all lists.** One row design in three sizes: with a picture of 90
at the right where the text matters (Latest, Saved, Downloaded, History,
playlists by rules, a show's episodes), with a cover of 48 at the left where the
order matters (Up Next, own playlists, Bookmarks), and with a cover of 68 for
what one finds (Search, the charts, Trending Episodes). The gap to the cover is
12, the line under a row starts at its words, and the dots stand at the row's
end. A row in an order has its title on up to two lines and is as high as its
words: 56 with one line, 79 with two. The title runs up to 12 before the handle.
While a row is dragged the others slide aside, and the order changes when the
finger lets go. Every list begins in one way: one or two quiet lines of 17 with
4 between them, then the pill at the page's side, then the rows. "Play" starts
the first episode and puts the next ones, 49 at most, on top of Up Next; the
short line says how many came and takes them out again. A tap on the words of a
line that says what came to Up Next opens it there, beside Undo. An episode that
is taken out of Up Next, with a swipe to the left or from its menu, says so in
the same line, and Undo puts it back at its place. A playlist has no picture
there. Up Next's second line is the ride's ("7 ready · 6h 42m"), and then the
first one says only how many episodes there are. A bookmark says where it is in
the small line over its title, as other rows say their date, and under the title
what was said there.

**A download has one place**, before the dots, on rows and on cards: a round
arrow to tap, a ring while it waits and loads, an exclamation mark after it
failed, and the arrow filled and quiet once the episode is on the phone. That
last one is no button. All four are 16 across, so nothing moves. A row in an
order has the sign small, 13 across, at the end of its grey line, and no arrow
to tap (its swipe downloads). Downloaded shows none for what is on the phone:
its grey line ends with the size, or with how far the download is, and its swipe
to the left removes it.

**Before the date** stands one small sign at most: the check of a played
episode, else the bookmark of a saved one, else the sign of a video. A list
never shows the sign it is made of: Saved has no bookmarks, History no checks.

**Player.** The cover's colour, darker towards the bottom. Picture 276 while
playing and 201 when paused (closed). Cover, date, title, show. The track with
chapters and amber ads. Speed, back, play, forward, sleep. Volume. Transcript,
AirPlay, Skip Ad, Up Next, all quiet; Skip Ad is always the words in a capsule,
amber while an ad plays. The note "Skipped a 33 s ad | Undo" has a place that is
always kept free. A panel takes the picture's place and the lower half never
moves. The line on how ad finding goes stands in the "…" menu's head and in the
note's place while something is going on. Speed and sleep open iOS's own menu
out of their buttons, in the long mini player too, and the menu's last entry
opens the sheet with every speed or any number of minutes. The sheet of the
sleep timer goes by use: the time that is left with "Turn Off" while one runs,
the ends, eight times in two rows of four ("5 min"), and "Other Time…", which
shows a field alone, with a way back; "Start" comes with the number. Chapters
are plain rows, three moving bars mark the one that plays, and a held or swiped
row skips one. That the phone made them is said under the last one. In both
players the list opens at its top, or with the row before the one that plays
when that one is further down, so no row is cut there. "Add Bookmark" is the
second entry of "…" and says what it did, with Undo beside it. "Clear Up Next"
is the last one. The chapter's name between the two times is the way to the
chapters; held, it goes a chapter back or on.

**The player's panels** (Up Next, Chapters, Notes, Bookmarks, and the transcript
where the player's words stay in sight beside it) have one head: the panel's
name, and at the right end its one own control, which is "Done" or the
transcript's magnifier. The lists begin at one place under it. The small cover
belongs to the words: on the open phone it stands over the date and the title in
the other half, 96 high, and everywhere else at the head of the panel. A tap on
it brings the big one back. The controls keep one place with a panel and
without: with the cover over them they are as far over the middle as they are
under it alone. Close and "…" stay the player's own, and the lit button in the
last row closes Up Next and the transcript. In one column the transcript is a
page of its own. Its words are in a book's face, 22 with a pitch of 30, the
spoken line white. While one searches the magnifier is lit, and a tap on it ends
the search. On the open phone a panel stands beside the player from the start:
the one last used there, or Up Next the first time, and in Books the chapters.
Closing it is remembered too. Once the phone is folded, a panel that one opened
by hand stays, and one that stood there because there was room makes way for the
cover.

**Mini player.** No button of it is ever grey. What was played last may not be
open yet after a cold start: then a tap opens it first and does what it says.

### 7.2 Books

**Home.** Switch. The Continue card, laid out the same way in every window: a
cover as large as those on the shelves, at its right the title, the chapter and
the time left, and level with the cover's lower edge a white pill "Resume" and a
circle for the other way (read or listen). Then Currently Reading, Read,
Downloaded, Next Up, To Read, the collections. A state has one word in the whole
app: "Downloaded" as in Podcasts, "To Read" as in the menu of a book. Open: the
card at the left, and at the right "Currently Reading ›" level with the switch,
over the next three of these books as rows. What comes after them is behind the
heading, and no shelf says the same again, so the order is the one of the closed
phone.

**New.** "Recently Added" as a grid, with its heading where Podcasts has "Latest
Episodes". The Continue card is only on Home.

**Library.** Links: Currently Reading, Read, Downloaded, Next Up, To Read,
Recently Added, with counts. Then the collections under a heading of their own,
when there are any, and "All Books", sorted by title, author or date in "…",
which also has Import Book. Open it is one page of the whole width: the links as
capsules in three columns, two while the phone is half folded, and the books six
beside each other.

**Search.** The same field and page as Podcasts, over titles, authors, series,
tags. The field says "Search Books" in every window. Before anything is typed it
shows the library's tags, the most used first, as the coloured tiles that
Podcasts has for its categories.

**A book's tile** is one cover in its own shape, standing on one line with the
others. Under it stand the title on up to two lines and a quiet line. Every tile
keeps the room of all three, so that the rows of a grid are level. The quiet
line never repeats the page's title: the author, what is left of a book that is
begun, on an author's page the year, on a series' page which book it is. A book
one has read says that first ("✓ Read · Rafael Quint"). Only the exception has a
mark: a small book after the words of a book that is a text alone, in a library
where most books can be heard. Holding a cover opens the menu, which goes on
with the book first, the way Mo last did, and then the other way. Only
"Currently Reading" on Home has a round button, with a ring that shows how far:
carrying on stays one tap there. As on New's episodes it ends the quiet line,
which stands right under the cover there and over the title.

**Book.** Like a show: the page in the cover's colour, the cover alone, right
under it a white pill "Resume" and a circle for the other way. Then the title
with its subtitle, one line "Mara Ellison · Read by Theo Grant" whose names are
links, three lines of the text with "More", and one quiet line "Readaloud ·
Downloaded · 8h 15m left", which also says how far a download is. The pill says
only what a tap does, in every window: with the time it would be 275 wide on the
closed phone, where Apple's is 204. So the quiet line ends with how far one is:
the time that is left of a book one listens to, as on Home's card, and "27%
read" for a book one reads. A book that is not begun has its status there. The
reading status and the downloads are in the "…" menu under Back. Then
"Information": the kind, the length and the year beside each other, and the
series, the collections and the tags in one line each, with a chevron right
after the last word. The page ends with the rest of the series and what else the
author wrote. Open: two halves. On every other page that is 600 wide or more, so
upright and on a phone on its side, the cover with its buttons stands at the
left of the words, and "Information" under both. There the pill is as wide as
the cover. Half folded and upright the buttons begin under the fold.

**Author, narrator, series, collection, tag, shelves:** title, count, grid. A
series names its author after the count.

**Player.** The Podcasts player with the same sizes. The chapter stands where
the date is. A pill has the chapter's name between the previous and the next
chapter. The last row holds Read, AirPlay, Sounds, Chapters: that last button is
the way to the chapters, is lit while they show and closes them again. A book
that is missing or did not open says so in the middle of the page, as every page
does.

**Reader.** Only an open phone that is held upright changes the page of the
book; the next paragraph says how. A tap or a swipe beside the page, at the wide
sides of an open phone, turns it like one on its edge. Its bar holds Back,
Contents, reading settings, bookmark and "…" (speed, sleep timer, sounds, pages
or scrolling, search). At the bottom stands the app's mini player, in its place
and its shape in every position: the chapter over the page one is on, and play;
the long one of the open flat phone, and every bar that is 340 wide or more,
also has one sentence back and on. The long one has the page at its right end. A
tap opens the player. A thin track along the glass's lower edge goes through the
chapter, and a sideways drag anywhere on the bar moves it. Open: two pages, one
on each side of the fold; upright and closed: one. A highlight and the sentence
that is read aloud lie behind the words, which keep the page's ink; in the list
of highlights a bar at the side has the colour. A swipe to the left deletes a
highlight there, as it does a bookmark. The contents are built like the player's
list of chapters: the name, and at the right end how long it is read aloud.
"Reading Settings" is as high as its rows and does not dim the page, which shows
each change at once. A tap on the page closes the sheet and does nothing else.

**Room for the hand** (Mo, 27 December: "Figure out the right distance for
bottom and move the text up. Keep that part blank and unresponsive so I can hold
the device from there"). On an open phone that is held upright, flat or half
folded, the page ends 132 above the lower edge. That is 22 mm of glass, 25 with
the frame: a thumb's width, and as much as a Kindle has under its page. The
words went down to 14 mm above the edge before, with the bar where the thumb is.
The bar stands above the empty part now. A tap or a swipe there does nothing. A
hand that rests there for 0.3 seconds puts the bars away and the words get their
room, 60 more, which is about two lines; a tap on the words brings the bars back
and the page ends higher again. Only the end of the page moves each time. The
line it begins with stays the same, and with it the place one reads at; only in
a table or beside a drop cap it can end up a little lower. In every other
position the words still keep the bars' room all the time.

### 7.3 Settings, one place

The account button opens Settings in both halves. The week's listening stands
first, as a number with its bars; it leads to Listening Stats. Then come three
short groups of rows with their present values: Downloads, Playback, Ad Skipping
and Notifications; Appearance, Reading and Sounds; Book Server, Import and
Export (with the folder of your own files) and About. Each opens a page of rows
with a grey value, minus and plus, or a switch; the text of the books is set
with the reader's own steppers. A switch that is on has iOS's own green: purple
marks a check or what can be tapped. An explanation stands under a group only
when the words of the row do not say it. Nothing is lost; the page "Settings" of
Books becomes these pages.

Every page of a sheet has the same edges: its groups stand where iOS puts the
sheet's title and its buttons, 16 from the edge, and the first one 8 under the
bar. The title is 19 semibold in the bar's row, on the first page too.

**A sheet closes in one way:** the round X at the leading top, which is the top
of the strip on a closed phone. A page inside it has Back in that place, never
both. A check stands only where something is saved (a theme, a playlist, the
order of the shows): it is the bar's one filled button, at the trailing end, and
X is its Cancel. No sheet has the word "Done".

### 7.4 Loading, empty and error

What has nothing to show says so in one pattern, the reader too, and
`podcasts/EmptyState` draws it: a quiet symbol 48 high, a title of 22, one or
two lines of 17 at most 300 wide and one capsule 48 high (purple words on grey,
white on a coloured page), with a second way on as a plain word under it. On a
half folded phone it stands off the fold, in the left half or in the lower one.

Every page draws its bar and its title at once, then still, quiet shapes in the
place of what comes. Empty and error pages have a symbol, one line, one sentence
and one button, in the middle of the free room. A book that is gone leads to the
Library, and only a page that could not be read offers "Try Again".

## 8. What was decided on the way

- **One name for one list.** "Up Next" means only the queue. The newest episodes
  are "Latest Episodes" wherever they stand, the started ones "Continue
  Playing".
- **Fewer of the same.** Charts and category tiles leave Home.
- **The reading theme no longer colours the library.** Appearance does, for the
  whole app.
- **Read and Listen on the covers become one button** (they were a choice of
  Claude's, told to Mo), and only Home's "Currently Reading" has it. Carrying on
  stays one tap there. On every other cover it is first in the menu that opens
  on holding.
- **A long press opens the menu.** Selecting starts from the page's "…" menu.
- **Search stays an ordinary tab** without a circle of its own, although Apple's
  guide shows one: Mo reported that circle as a bug.
- **Left out because our data cannot say it:** ratings, channel logos, "Report a
  Concern", "Ask Siri".
- **Left out on purpose:** a zoom from a book's tile (its page would close when
  pulled down) and a zoom out of the mini player (it belongs to iOS's tab bar).
  Both were tried and dropped before.
- **Two panes are two React views.** expo-router's split view cannot stand
  inside our tabs, and the one of react-native-screens is marked experimental.

### The design leads' first round (Fable, 25 December)

Two of them looked at 249 pictures, one at Podcasts, one at Books, and ranked 33
findings. 28 were taken; sections 7.1 to 7.4 say how the pages look now. The
ones that change most: Home begins with Up Next, a download has one place, the
switch shows which half is on, "Skip Ad" is always said in words, covers in
Books carry no button, the book page has one quiet head and a "…" menu, and the
reader's bar is the app's mini player. What was left out, and why:

- **Half folded grids in the middle of the fold.** They would no longer begin
  under their title, the switch and the heading. Today they keep the fold free,
  which is what counts.
- **Small titles on the lists behind a link.** Where the bars stand at the side
  nothing stands beside the title, so it may be large. Upright, Back stands
  there, and iOS makes it small.
- **The switch over the search field.** The field is iOS's own, and Apple puts
  what narrows a search under its field too.
- **Two buttons less in the reader's strip.** Mo wants what is used most in
  sight, and the reader has no tabs that need the room.
- **No "Starred" for new libraries.** Starter playlists are saved data.
- **A narrow Reading Settings panel in the right half.** iOS gives a sheet no
  width there. The page is bright behind it now, which was the point.

### The design leads' second round (Fable, 25 December)

Two fresh ones looked at the 532 pictures that came after the first round and
had 45 points. 33 were taken; sections 6 and 7 say how the pages look now. The
ones that change most: a row in an order has its title on two lines, every panel
of both players has one head and stands beside the player from the start on the
open phone, covers carry nothing, the sleep timer's sheet goes by use, a state
has one word in the whole app, "Settings" is called so, and the transcript is
set like a book. What was left out, and why:

- **No round download button on the page of a show one follows.** Apple's app
  has it there; it was measured in Mo's recording.
- **No fade of the page under the mini player.** In Mo's recordings of Apple's
  app the page stands at full strength there, closed and open.
- **No chapter capsule in the podcast player instead of the volume.** The player
  is Apple's, whose volume row stays.
- **No other shape for Saved or for bookmarks.** Both are Apple's own.
- **Up Next stays among Library's links,** where Mo looks for all lists.
- **Close stays where iOS puts it on a half sheet.** On a closed phone that is
  inside the sheet, not in the strip.
- **The reader's text keeps its columns.** Readium lays them out.
- **Nothing more for a regular iPhone on its side.** Mo does not use it.
- **Both Homes stay one column on the open phone held upright.**

Found by hand after that round: with every choice of the sleep timer over the
keyboard the sheet reached up to the clock of a closed phone. So "Other Time…"
shows the field alone, with a way back.

### The design lead's third and last round (Fable, 25 December)

A fresh one looked at the 344 new pictures and had 11 points. Seven were taken:
the cover stands over the words when a panel is beside the player, Downloaded
has the row of the other lists, a book one has read says so in grids too, the
page of something that is gone leads to the Library, the buttons of the sleep
timer say "min", no loading lines under a hint in the reader's search, and every
play circle can be touched 44 wide. What was left out, and why:

- **The show's picture goes on under the strip of buttons.** In Mo's recording
  of Apple's app it is as wide as the glass and lies behind the strip, and so it
  is in the mockup.
- **Library's links are capsules where they stand in columns.** Those are
  Apple's own, measured in the same recording. In one column they are rows.
- **Books and Podcasts keep the speeds each had to choose from.** People know
  them, and any other speed is one tap further.
- **The list stays in the right half, on every page.** Turned round for single
  pages nobody would know where to look.

## 9. The order of the work

1. **Shared parts, side by side:** colours, type, buttons and symbols; the
   frame, the fold and the bars; rows, menus, groups and empty pages; the one
   tab bar; the player's layout.
2. **The pages, side by side, in eight groups:** Podcasts Home, New and Search;
   Library and its lists; show, publisher and episode; the podcast player and
   transcript; Books' Home, Library and book page; Books' player; the reader;
   settings.
3. **A second look** at a full new set of pictures.
4. **A design lead's look** by Fable, at most three rounds.
5. **The look is frozen.** Bug checks by Opus, then Fable, with speed against
   the numbers from before (`tools/fork/ui-checks/speed.sh`), until a round
   finds nothing real.
6. **One pull request, merge, one TestFlight build.**

## 10. Mo's words of 25 December that no other document has

- "Top part should be more smooth and rest of page should match the colors. Look
  at podcast app screenshots I sent. I want the same everywhere."
- "Have it match the podcast app as much as possible. Exact font and look and
  functionality. … Should work in all orientations. Go thoroughly", "while
  keeping the extra stuff I added".
- "The icons look cheap and generally a lack of detailed polish".
- The publisher "should be a clickable link like podcast app".
- "New should use design language of this new but should have functionality of
  the new page I have. I like seeing and opening to the new page to see what's
  new".
- "Did you implement long press stuff?" Holding a show works wherever its tile
  stands.
- "Make sure search podcast is still there"; a search scope "Library": "Don't
  need this".
- "Picture of cover are here is not sized right": small covers show the whole
  cover.
- "The 45 is too big for that button": the number in the round skip arrow.
- "Where is the book part so I can switch to books from podcast?": the switch
  stands under the title in every position.
- 26 December: "When I add something to up next keep the undo thing but I should
  be able to click the rest of that bubble to open up the up next items", and on
  the mockup's Up Next: "Should be able to swipe left to delete these on the up
  next list".
