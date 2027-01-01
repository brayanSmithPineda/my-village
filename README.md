# My Village

Choose a buddy, choose a habit, and start a focus timer. While you work, your buddy builds a village. A few minutes of practice might lay the foundation for a waterwheel. Come back tomorrow to finish it.

[Play the hosted game](https://my-2027-house.vercel.app/) · [Jugar en español](https://my-2027-house.vercel.app/?lang=es) · [Setup](SETUP.md) · [Contribute](CONTRIBUTING.md)

<p align="center">
  <img width="30%" src="docs/camp.png" alt="First day at the campsite">
  <img width="30%" src="docs/focus.png" alt="A buddy working during a focus session">
  <img width="30%" src="docs/village.png" alt="Preview of the finished village at night">
</p>

## Meet Sunny

<img src="docs/golden.png" alt="Sunny, a voxel golden retriever puppy with floppy ears and a pink tongue" width="128">

Pick **Golden Retriever** under Featured when you start, or use **Village settings → Change buddy** to switch and choose a coat from cream to deep honey. Your buddy keeps their name and adoption date.

## How it works

- **Choose a long-term goal.** Open Goals → New goal. Track focus hours, distinct habit days, completed tasks, milestones, money or another quantity. Linking habits and tasks includes their past work. Enter the current total for money or quantities. Add a reason, an optional target date, and a landmark.
- **Make a vision board.** Pick a year or leave a goal undated. Choose an illustrated landmark or a personal cover. Journey collects milestone notes, photos and village replays. Photos use IndexedDB and stay in the browser where you add them. Clearing site data removes them, including for signed-in players.
- **Share a poster.** Select up to six goal titles, then preview a 1080 × 1920 PNG before downloading or sharing it. The poster includes your buddy and illustrated landmarks. Check the selected titles for personal information.
- **Write to Future Me.** Save a draft or seal a letter until December 31 of the chosen year. The app hides sealed text according to the device date. Annual letters are part of your private save and are separate from Christmas letters. Anyone with access to the save can read the text.
- **Grow a landmark.** Each quarter of your target adds a construction stage. Star up to three goals to feature their islands. Use View in village to find any goal, or tap its landmark to open it. Weekly reflection summarizes your progress and saves your plan for next week.
- **Task reminders.** Open Settings → Task reminders and enable notifications for this browser. Choose a daily time for pending and overdue tasks, optional four-hour repeats until 8 PM, and halfway and completion alerts for task timers. Click a notification to open Today. Task names stay hidden unless you enable them. Keep the village tab open in the background. Browser suspension or sleep can delay reminders.
- **Focus time.** On the village screen, compare today, this week (Monday onward) or all time. Goal bars show overall progress toward the target. Habit bars compare time spent during the selected period. Select a row to open the goal or start a habit timer. On smaller screens, tap the time summary to expand it.
- **Notebook.** Open Today → Notebook or use Notebook during a focus session. Rename open tasks in place, write notes under each task, and search task names and notes. Use Details to schedule or delete a task. The scratchpad holds freeform notes across days. Inline edits save as you type. Start a line with `/` to choose bullets, numbered lists or clickable checklists. Enter continues the list, Tab indents, Shift+Tab outdents, and Ctrl+M restores Tab navigation. Checklists are independent of village tasks.
- **Plan your day.** Open Today, type a task and press Enter. Tap its title to set a due date, priority, habit or timer. Quick tasks can be checked off by hand. For timed tasks, use **Adjust time** to change the total while you work. **Finish early** checks off the task and saves actual time. Linked habits still require a completed timer. Carry unfinished work forward or reschedule it.
- **Focus at your pace.** Pause and resume a session, keep the minutes you earned, and finish the timer to complete your habit.
- **Share your week.** After a focus session, open Share and choose Preview my week. Save a vertical video or use the device share sheet where available. The recap shows the last seven days of village growth, focus minutes and completed buildings. Task text stays private.
- **Explore the village.** Drag with one finger or the left mouse button to move the island. Pinch or scroll to zoom. Toggle ↻ to rotate, or drag with the right mouse button. Tap ⌂ to reset the view.
- **Build outdoors.** Pick a project for each habit. Earn coins for decorations and explore different weather, lighting, and art styles.
- **Bring a buddy.** Share or copy a game link to unlock a second companion. A personal invitation through Friends connects two players, who can visit, focus together and earn rewards.
- **Start as a guest.** Progress stays in browser storage. Clearing site data removes local saves. Sign in for cloud sync and social features.

## Run locally

Use Node.js 22.12 or newer and npm. From the project root, run

```sh
npm ci
npm run dev -- --port 5174
```

Open [localhost:5174](http://localhost:5174/). Guest play works without credentials. Try [the 2D view](http://localhost:5174/?2d) if WebGL is unavailable.

For sign-in, use your own Supabase project. Follow [the setup guide](SETUP.md) for migrations, authentication, deployment and browser tests. Keep private keys out of browser configuration.

## Project map

| Directory | What lives there |
| --- | --- |
| `src/` | TypeScript app, timers, local saves, translations and social features |
| `src/house/` | Three.js scenes, models, camera controls and 2D fallback |
| `supabase/migrations/` | Database schema, access policies and friendship rewards |
| `tests/` | Node tests and Chromium scenarios |

Run `npm test` for logic checks and `npm run build` for type checking and a production build.

## License and artwork

The source code and documentation are available under the [MIT License](LICENSE). The project name and logo remain with their owner. The logo, screenshots and standalone artwork are excluded from the MIT grant. The model-generating code is included. Dependencies retain their own licenses.

This edition includes original companions. The hosted game may offer additional characters.
