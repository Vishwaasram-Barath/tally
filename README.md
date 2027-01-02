# Nibbledger

*Formerly Tally. Some addresses and commands below still use the old name.*

MacroFactor asked me for money. I have a Claude subscription and a stubborn streak. So I built my own.

Nibbledger is a calorie and macro tracker for your phone and PC. It installs from the browser, works offline, syncs through your own free Supabase project, and has no paywall, because I'd only be charging myself.

## What it does

- Food log by the hour, with barcode scanning, nutrition label reading, quick add, recipes and saved meals
- Food search through Open Food Facts and USDA, with an emoji for nearly everything
- Weight trend, expenditure estimate, goals and a weekly check-in
- Micronutrients, body metrics and progress photos
- A guided setup, dark and light themes, and a few animations so it feels alive

## What it doesn't do (the honest part)

- **No photo logging inside the app.** To log a meal from a photo you send it to Claude, which writes it to your diary through a connector. You need your own Claude account for that.
- **It's a hobby server.** You can use mine (below) or set up your own Supabase and Cloudflare (free plans, steps further down).
- **Estimates are estimates.** A photo of dal cannot tell how much ghee went in. The expenditure maths is my own approximation, not MacroFactor's.
- **No Indian food database yet.** You can import a CSV of your own.
- **Steps are typed or imported.** Nothing reads them from your phone.
- **Photos are not in the backup file.**
- **Lightly tested.** It has run on one Android phone and one Windows PC. iPhone is untried.
- **Use Chrome to install on Android.** Brave gives you a shortcut wearing a Brave badge.

Not affiliated with or endorsed by MacroFactor. The male body fat pictures are cropped from its app and belong to its makers. The code is under the [MIT licence](LICENSE), which does not cover those pictures. This is a personal project, and nothing in it is medical or diet advice.

## Just want to use it?

No setup needed: open **https://tally-bhf.pages.dev** and sign in or press **Create account**.

New accounts are switched off most of the time. If it won't let you in, ask me to open them.

Before you do:

- Your diary is stored in my Supabase project. Other users can't see it, but I technically can, as I run the database.
- It runs on free plans, so there's no promise it stays up. Export a backup now and then under *More > Data Export*.
- For USDA food search, add your own free key under *More > Account*.

### Put it on your phone

**Android**
1. Open the link in **Chrome** (not Brave).
2. Tap **⋮ > Add to Home screen > Install**.

**iPhone or iPad** (not tried yet)
1. Open the link in **Safari**.
2. Tap **Share > Add to Home Screen**, leaving **Open as Web App** on if you see it.

**PC:** use the install icon in Chrome's or Edge's address bar.

## Running your own

Run every command below in PowerShell, inside this project folder. You need [Node.js](https://nodejs.org) 22.12 or newer.

```powershell
npm install
```

## Try it on this PC (no accounts needed)

```powershell
npm run dev -- --mode localcheck
```

Open http://localhost:5173. In this mode the data stays in that browser only and nothing reaches your Supabase project. Stop it with Ctrl+C.

Plain `npm run dev` uses `.env.local` if that file exists, so it signs in to your **real** account.

## First-time setup online

1. **Supabase.** Create a free project at supabase.com. Under *Project Settings > JWT Keys*, make sure the current signing key is asymmetric (ES256).
2. Copy `.env.example` to `.env.local` and fill in the project URL and the **publishable** key. Never put the secret or service_role key there.
3. Sign in and link the project (the project ref is the first part of your project URL):

```powershell
npx supabase login
```
```powershell
npx supabase link --project-ref YOUR_PROJECT_REF
```

4. Create the tables and the connector:

```powershell
npx supabase db push --remote
```
```powershell
npx supabase functions deploy mcp
```

5. **Cloudflare Pages** (free account). Sign in and create the project once, then build and upload. The project step prints your address.

```powershell
npx wrangler login
```
```powershell
npx wrangler pages project create tally --production-branch main
```
```powershell
npm run build
```
```powershell
npx wrangler pages deploy dist --project-name tally --branch main
```

6. **Supabase settings** (dashboard):
   - *Authentication > URL Configuration*: set the Site URL to your Pages address.
   - *Authentication > OAuth Server*: turn it on, set the authorization path to `/oauth/consent`, allow dynamic client registration.
7. Open your Pages address and press **Create account**. Then turn **off** new sign-ups (*Authentication > Sign In / Providers*), so nobody else can use your project.

Do not run `supabase config push`: `supabase/config.toml` holds the localhost address and would overwrite the Site URL.

## Reminders (optional)

Daily weigh-in, food log and weekly check-in notifications, turned on per device under *More > Reminders*. On your own server, set them up once:

```powershell
npx supabase db push --remote
```
```powershell
node scripts/setup-reminders.mjs https://your-app.pages.dev
```
```powershell
npx supabase functions deploy remind
```

Then paste `supabase/.temp/reminders-cron.sql` into the Supabase SQL editor, run it, and build and deploy the app again.

## Install on your devices

- Android: open the address in Chrome, menu > *Add to Home screen* > *Install*.
- Windows: in Chrome or Edge, use the install icon in the address bar.

## Finding your way around

- Bottom bar: **Dashboard**, **Food Log**, **+** (Search, Barcode, AI, Weight, Recipes, Quick Add, Photos, Metrics), **Strategy**, **More**.
- **Food Log**: tap the + beside an hour to log at that time. Tap an entry to change it.
- **Strategy**: your goal, program and weekly check-in.
- **More**: Account, Integrations, Units, how each screen looks, Expenditure, Strategy (check-in settings), Recipes, Data Export, Nutrition Data Manager, Run setup again.

## Connect Claude

1. On claude.ai: *Settings > Connectors > Add custom connector*.
2. URL: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/mcp`. *More > Integrations* in Nibbledger shows the last food Claude logged.
3. Sign in on the Nibbledger page that opens and press **Approve**.
4. In the Claude app, send a meal photo or "log 2 rotis and a bowl of dal for lunch in Nibbledger".

## Backups

*More > Data Export*: **Export everything as JSON** makes a backup and **Restore from a JSON backup** reads it back. Progress photo files are not inside the backup.

## Food data

- Barcodes come from Open Food Facts.
- For generic foods, get a free key at https://fdc.nal.usda.gov/api-key-signup and enter it under *More > Account*.
- Indian foods: download the Indian Nutrient Databank, save the sheet as CSV (values per 100 g) and use *More > Data Export > Import foods from CSV*. It needs a `food_name` and an `energy_kcal` column, and reads `protein_g`, `carb_g`, `fat_g`, `fibre_g`. These names were not checked against the real file. Its licence is unclear, so keep the file in `data/` (ignored by git) and do not publish it.

## Tests

```powershell
npm test
```
```powershell
npm run test:connector
```

Tests use made-up data and a database in memory; they never touch your project.
