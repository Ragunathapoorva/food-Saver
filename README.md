 # FoodSaver React + TypeScript + Supabase 
 
<div align="center">

# FoodSaver


**Rescue surplus food. Share hope.**


A community food-sharing platform that connects food donors with receivers, built with React, TypeScript and Supabase.


![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20RLS-3ECF8E?logo=supabase&logoColor=white)

</div>

 <img width="1436" height="672" alt="Screenshot 2026-12-13 135712" src="https://github.com/user-attachments/assets/f372cb25-ba3d-4d91-856a-61ee53b6a46b" />

<img width="1908" height="891" alt="Screenshot 2026-12-12 222214" src="https://github.com/user-attachments/assets/a1a6df4c-c82a-43ce-ae86-47530322d2ae" />


<img width="1905" height="903" alt="Screenshot 2026-12-13 134816" src="https://github.com/user-attachments/assets/5de0e41b-1b3a-43e7-bc1d-7ead552ac817" />
<img width="1908" height="899" alt="Screenshot 2026-12-13 134742" src="https://github.com/user-attachments/assets/57052eba-d98b-419d-b806-dc87c079ccb6" />
<img width="1884" height="875" alt="Screenshot 2026-12-13 135327" src="https://github.com/user-attachments/assets/986832c7-ab1b-4272-b0b3-dcd0e25cd5b6" />

<img width="1898" height="881" alt="Screenshot 2026-12-13 134750" src="https://github.com/user-attachments/assets/04eeba84-d968-49bb-b910-0a8cfa569aef" />
<img width="1880" height="908" alt="Screenshot 2026-12-13 134727" src="https://github.com/user-attachments/assets/a9646134-1b0a-42ad-ab73-9661f1189663" />
<img width="1895" height="899" alt="Screenshot 2026-12-12 222253" src="https://github.com/user-attachments/assets/2eca9694-1a99-475d-bcaa-5e8091fd1988" />


##  Project Structure

```text

food-Saver/
├── src/
│   ├── lib/
│   │   └── supabase.ts        # Supabase client + configuration check
│   ├── App.tsx                # Main UI: auth, discover, donations, bookings, admin
│   ├── auth.ts                # signUp / signIn / signOut helpers
│   ├── main.tsx               # React entry point
│   ├── index.css              # Global styles and component styling
│   └── vite-env.d.ts          # Vite type declarations
├── supabase/
│   └── schema.sql             # Tables, triggers, RLS policies, booking RPC
├── index.html                 # HTML shell, meta tags, font imports
├── tailwind.config.ts         # Theme: cream palette, fonts, shadows
├── postcss.config.js          # Tailwind + Autoprefixer
├── tsconfig.json              # TypeScript configuration
├── package.json               # Scripts and dependencies
└── README.md

```


<div align="center">

# FoodSaver


**Rescue surplus food. Share hope.**


A community food-sharing platform that connects food donors with receivers, built with React, TypeScript and Supabase.


![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20RLS-3ECF8E?logo=supabase&logoColor=white)

</div>

---


## Overview

Every day, good food is thrown away while people nearby need it. **FoodSaver** closes that gap. Donors (households, restaurants, shops) list surplus food, receivers request what they need, and both sides follow the pickup from request to collection. An admin dashboard gives oversight of the whole community.

The application is a single-page React app backed by **Supabase** for authentication, a PostgreSQL database and Row Level Security. Business rules such as stock locking and the booking state machine are enforced **in the database**, not only in the UI.

## 📸 Screenshots

<p align="center">
  <img width="900" alt="FoodSaver landing and sign in" src="https://github.com/user-attachments/assets/a1a6df4c-c82a-43ce-ae86-47530322d2ae" />
</p>
<p align="center">
  <img width="440" alt="Discover food" src="https://github.com/user-attachments/assets/5de0e41b-1b3a-43e7-bc1d-7ead552ac817" />
  <img width="440" alt="Food listings" src="https://github.com/user-attachments/assets/57052eba-d98b-419d-b806-dc87c079ccb6" />
</p>
<p align="center">
  <img width="440" alt="My donations" src="https://github.com/user-attachments/assets/986832c7-ab1b-4272-b0b3-dcd0e25cd5b6" />
  <img width="440" alt="Bookings and pickup tracking" src="https://github.com/user-attachments/assets/04eeba84-d968-49bb-b910-0a8cfa569aef" />
</p>
<p align="center">
  <img width="440" alt="Admin dashboard" src="https://github.com/user-attachments/assets/a9646134-1b0a-42ad-ab73-9661f1189663" />
  <img width="440" alt="Create a listing" src="https://github.com/user-attachments/assets/2eca9694-1a99-475d-bcaa-5e8091fd1988" />
</p>

##  Features

### For everyone
- Email and password sign up and sign in with Supabase Auth
- Role chosen at signup (**Donor** or **Receiver**) and stored in a `profiles` table
- Responsive, cream-and-green UI built with Tailwind CSS

###  Donors
- Create food donations with title, description, category, quantity, unit, pickup address and expiry time
- Manage their own donations and watch their status change (available, reserved, completed, expired)
- Confirm requests, mark food as ready for pickup, complete or cancel bookings, and add pickup notes

### Receivers
- Browse all currently available food
- Request a quantity of any listing with a single click
- Track each booking through a visual progress stepper with the latest pickup update and note

### Admins
- Overview stats: listings, bookings and completed pickups
- Community member list with roles
- Can see and manage every listing and booking
- Admin role is granted manually in the database, never through public signup

## Security and Data Integrity

| Concern | How it is handled |
| --- | --- |
| Authorization | Row Level Security on the Supabase tables, with role-based access for donors, receivers and admins |
| Privilege escalation | Admin role cannot be chosen at signup; it is granted manually in the database |
| Overbooking | Bookings are created through the `create_food_booking` RPC, so stock is checked and reserved on the server instead of in the browser |
| Role checks in the UI | Only receivers can request food, only donors and admins can advance a booking, and donors cannot book their own donation |
| Secrets | Only the public anon key is used in the browser; `.env` is git-ignored |

##  Booking Lifecycle

```text
requested ──► confirmed ──► ready ──► completed
    │              │           │
    └──────────────┴───────────┴──► cancelled
```

##  Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6 |
| Styling | Tailwind CSS 3, PostCSS, Autoprefixer |
| Backend | Supabase (PostgreSQL, Auth, Row Level Security, RPC) |
| Client SDK | `@supabase/supabase-js` |
| Fonts | Inter, Plus Jakarta Sans |


## Database Schema

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "id"
    PROFILES ||--o{ DONATIONS : "donor_id"
    PROFILES ||--o{ BOOKINGS : "receiver_id"
    DONATIONS ||--o{ BOOKINGS : "donation_id"
    BOOKINGS ||--o{ PICKUP_UPDATES : "booking_id"
    PROFILES ||--o{ PICKUP_UPDATES : "updated_by"
```


| Table | Purpose | Key columns |
| --- | --- | --- |
| `profiles` | One row per auth user | `id`, `full_name`, `phone`, `role` (`app_role`: donor / receiver / admin), `created_at` |
| `donations` | Food offered by donors | `donor_id`, `title`, `description`, `category`, `quantity`, `unit`, `expiry_at`, `pickup_address`, `status` (`donation_status`), `created_at` |
| `bookings` | Receiver requests | `donation_id`, `receiver_id`, `quantity`, `status` (`booking_status`), `created_at` |
| `pickup_updates` | Timeline of pickup progress | `booking_id`, `updated_by`, `status`, `note`, `created_at` |

The `create_food_booking(listing, quantity)` RPC creates bookings on the server.


##  Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18 or newer
- A free [Supabase](https://supabase.com/dashboard) project

### 1. Clone and install


```bash
git clone https://github.com/Ragunathapoorva/food-Saver.git
cd food-Saver
npm install
```


### 2. Configure environment variables

Create a `.env` file in the project root. In Supabase go to **Project Settings → API** and copy the Project URL and the anon / publishable key:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```


> Never put the `service_role` key in a Vite frontend and never commit `.env` to Git.

### 3. Create the database

Open **Supabase → SQL Editor → New query**, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. This creates the tables, RLS policies and the booking function (`profiles`, `donations`, `bookings`, `pickup_updates`).

### 4. Run the app

```bash
npm run dev
```

Open the URL printed in the terminal (usually `http://localhost:5173`).

### 5. Create an administrator (optional)

1. Sign up normally in FoodSaver.
2. In **Supabase → Authentication → Users**, copy your user's UUID.
3. Run in the SQL Editor:

```sql
update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';
```

4. Sign out and sign back in. Admin signup is intentionally not available publicly.

##  Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Type-check with `tsc` and build for production |
| `npm run preview` | Preview the production build locally |

##  Deployment

The app is a static Vite build and deploys well on Vercel, Netlify or GitHub Pages.

1. Run `npm run build` (output in `dist/`).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables on your host.
3. In Supabase **Authentication → URL Configuration**, add your deployed URL to the allowed redirect URLs.

##  Roadmap

- [ ] Food photo upload using Supabase Storage
- [ ] Search, filters and category browsing
- [ ] Location-based "near me" discovery
- [ ] Email and push notifications for booking updates
- [ ] Automatic expiry of overdue listings
- [ ] Ratings and donor reputation

## Contributing

Contributions, issues and feature requests are welcome.

1. Fork the repository
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push and open a Pull Request

##  Author


**Ragunath**
- GitHub: [@RagunathApoorva](https://github.com/RagunathApoorva)
- Portfolio: [https://ragunathsuresh-portfolio.vercel.app/](https://ragunathsuresh-portfolio.vercel.app/)

---

<div align="center">


</div>
