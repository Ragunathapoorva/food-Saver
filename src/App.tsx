
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { Session } from '@supabase/supabase-js';

type Role = 'donor' | 'receiver' | 'admin';
type FoodStatus = 'available' | 'reserved' | 'completed' | 'expired';
type BookingStatus = 'requested' | 'confirmed' | 'ready' | 'completed' | 'cancelled';

type Profile = {
  id: string;
  full_name: string;
  role: Role;
  phone: string | null;
};

type FoodListing = {
  id: string;
  donor_id: string;
  title: string;
  description: string | null;
  category: string;
  quantity: number;
  unit: string;
  pickup_address: string;
  expiry_at: string;
  status: FoodStatus;
  created_at: string;
};

type Booking = {
  id: string;
  donation_id: string;
  receiver_id: string;
  quantity: number;
  status: BookingStatus;
  created_at: string;
  donation?: FoodListing;
};

type PickupUpdate = {
  id: string;
  booking_id: string;
  updated_by: string;
  status: string;
  note: string | null;
  created_at: string;
};

const bookingSteps: BookingStatus[] = [
  'requested',
  'confirmed',
  'ready',
  'completed',
];

const statusLabel: Record<BookingStatus, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'donor' | 'receiver'>('receiver');
  const [activeTab, setActiveTab] = useState<'discover' | 'donations' | 'bookings' | 'admin'>('discover');

  const [listings, setListings] = useState<FoodListing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [pickupUpdates, setPickupUpdates] = useState<PickupUpdate[]>([]);

  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showListingForm, setShowListingForm] = useState(false);
  const [search, setSearch] = useState('');

  const [foodForm, setFoodForm] = useState({
    title: '',
    description: '',
    category: 'Other',
    quantity: '1',
    unit: 'portions',
    pickup_address: '',
    pickup_before: '',
  });

  const message = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 4500);
  };

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      message(error.message);
      return;
    }

    setProfile(data as Profile | null);
  }, []);

  const loadData = useCallback(async (currentProfile: Profile) => {
    if (!supabase) return;

    const [foodResult, bookingResult, updatesResult] = await Promise.all([
      supabase
        .from('donations')
        .select('*')
        .order('created_at', { ascending: false }),

      supabase
        .from('bookings')
        .select('*, donation:donations(*)')
        .order('created_at', { ascending: false }),

      supabase
        .from('pickup_updates')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    if (foodResult.error) {
      message(foodResult.error.message);
    } else {
      setListings((foodResult.data ?? []) as FoodListing[]);
    }

    if (bookingResult.error) {
      message(bookingResult.error.message);
    } else {
      setBookings((bookingResult.data ?? []) as Booking[]);
    }

    if (updatesResult.error) {
      message(updatesResult.error.message);
    } else {
      setPickupUpdates((updatesResult.data ?? []) as PickupUpdate[]);
    }

    if (currentProfile.role === 'admin') {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) message(error.message);
      else setProfiles((data ?? []) as Profile[]);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    async function initialize() {
      const { data, error } = await supabase!.auth.getSession();

      if (error) message(error.message);
      if (!mounted) return;

      setSession(data.session);

      if (data.session?.user) {
        await loadProfile(data.session.user.id);
      }

      if (mounted) setLoading(false);
    }

    void initialize();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);

        if (!nextSession) {
          setProfile(null);
          setListings([]);
          setBookings([]);
          setPickupUpdates([]);
          setProfiles([]);
        } else {
          window.setTimeout(() => {
            void loadProfile(nextSession.user.id);
          }, 0);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  useEffect(() => {
    if (profile) void loadData(profile);
  }, [profile, loadData]);

  const visibleListings = useMemo(
    () =>
      listings.filter(
        item =>
          item.status === 'available' &&
          new Date(item.expiry_at).getTime() > Date.now() &&
          `${item.title} ${item.description ?? ''} ${item.pickup_address} ${item.category}`
            .toLowerCase()
            .includes(search.toLowerCase())
      ),
    [listings, search]
  );

  const myBookings = bookings.filter(
    item =>
      profile &&
      (profile.role === 'admin' ||
        item.receiver_id === profile.id ||
        item.donation?.donor_id === profile.id)
  );

  const myDonations = listings.filter(
    item =>
      profile &&
      (profile.role === 'admin' || item.donor_id === profile.id)
  );

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;

    setBusy(true);

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: {
            data: {
              full_name: fullName,
              role,
            },
          },
        });

        if (error) throw error;

        if (data.session) {
          message('Account created. Welcome to FoodSaver!');
        } else {
          message('Account created. Check your email to confirm your address, then sign in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });

        if (error) throw error;
        message('Signed in successfully.');
      }
    } catch (error) {
      message(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) message(error.message);
    else message('You have signed out.');
  }

  async function createListing(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !profile) return;

    const quantity = Number(foodForm.quantity);
    const expiryAt = new Date(foodForm.pickup_before);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      message('Enter a valid quantity.');
      return;
    }

    if (Number.isNaN(expiryAt.getTime()) || expiryAt <= new Date()) {
      message('Choose a future pickup deadline.');
      return;
    }

    setBusy(true);

    const { error } = await supabase.from('donations').insert({
      donor_id: profile.id,
      title: foodForm.title,
      description: foodForm.description || null,
      category: foodForm.category,
      quantity,
      unit: foodForm.unit,
      pickup_address: foodForm.pickup_address,
      expiry_at: expiryAt.toISOString(),
      status: 'available',
    });

    setBusy(false);

    if (error) {
      message(error.message);
    } else {
      message('Food donation published!');
      setShowListingForm(false);
      setFoodForm({
        title: '',
        description: '',
        category: 'Other',
        quantity: '1',
        unit: 'portions',
        pickup_address: '',
        pickup_before: '',
      });
      await loadData(profile);
    }
  }

  async function bookFood(item: FoodListing) {
    if (!supabase || !profile) return;

    const quantity = window.prompt(
      `How many ${item.unit} would you like to request?`,
      '1'
    );

    if (quantity === null) return;

    const amount = Number(quantity);

    if (
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > item.quantity
    ) {
      message(`Enter a whole number from 1 to ${item.quantity}.`);
      return;
    }

    setBusy(true);

    const { error } = await supabase.rpc('create_food_booking', {
      p_donation_id: item.id,
      p_quantity: amount,
    });

    setBusy(false);

    if (error) {
      message(error.message);
    } else {
      message('Booking request sent to the donor.');
      await loadData(profile);
    }
  }

  async function updateBooking(booking: Booking, nextStatus: BookingStatus) {
    if (!supabase || !profile) return;

    if (profile.role !== 'donor' && profile.role !== 'admin') {
      message('Only the donor or admin can update this booking.');
      return;
    }

    setBusy(true);

    const { error } = await supabase
      .from('bookings')
      .update({ status: nextStatus })
      .eq('id', booking.id);

    if (error) {
      setBusy(false);
      message(error.message);
      return;
    }

    const note =
      nextStatus === 'confirmed'
        ? 'The donor confirmed this food request.'
        : nextStatus === 'ready'
          ? 'The food is ready for pickup.'
          : 'Food handover completed.';

    const { error: updateError } = await supabase
      .from('pickup_updates')
      .insert({
        booking_id: booking.id,
        updated_by: profile.id,
        status: nextStatus,
        note,
      });

    setBusy(false);

    if (updateError) {
      message(`Booking updated, but pickup tracking could not be saved: ${updateError.message}`);
    } else {
      message(`Booking updated: ${statusLabel[nextStatus]}.`);
    }

    await loadData(profile);
  }

  if (loading) {
    return (
      <main className="center-page">
        <div className="spinner" />
        <p>Loading FoodSaver…</p>
      </main>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="setup-page">
        <div className="setup-card">
          <div className="brand-mark">🌿</div>
          <p className="eyebrow">FOODSAVER · BACKEND SETUP</p>
          <h1>Connect your Supabase project</h1>
          <p>Add your Supabase project URL and publishable key to your .env file.</p>
          <ol>
            <li>Create a project in the <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Supabase Dashboard ↗</a>.</li>
            <li>Copy the Project URL and anon/publishable key from Project Settings → API.</li>
            <li>Add both values to your .env file.</li>
            <li>Restart the dev server with <code>npm run dev</code>.</li>
          </ol>
          <div className="notice">Never put your Supabase service-role key in frontend code.</div>
        </div>
      </main>
    );
  }

  if (!session || !profile) {
    return (
      <main className="auth-page">
        <div className="auth-aside">
          <a className="brand" href="#">
            <span className="brand-mark">🌿</span>
            <span>FoodSaver<small>GOOD FOOD. SHARED WELL.</small></span>
          </a>
          <div>
            <p className="eyebrow">A LITTLE GOOD GOES A LONG WAY</p>
            <h1>Rescue food.<br /><em>Share hope.</em></h1>
            <p>Connect surplus food with people who need it. Every listing can make a difference.</p>
          </div>
          <div className="aside-foot">A community-powered food rescue platform.</div>
        </div>

        <section className="auth-panel">
          <div className="auth-box">
            <p className="eyebrow">WELCOME TO FOODSAVER</p>
            <h2>{authMode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
            <p className="muted">
              {authMode === 'signup'
                ? 'Join the community as a food donor or receiver.'
                : 'Sign in to continue to your dashboard.'}
            </p>

            <form onSubmit={submitAuth} className="stack-form">
              {authMode === 'signup' && (
                <>
                  <label>
                    Full name
                    <input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" />
                  </label>
                  <label>
                    I want to
                    <select value={role} onChange={e => setRole(e.target.value as 'donor' | 'receiver')}>
                      <option value="receiver">Receive food</option>
                      <option value="donor">Donate food</option>
                    </select>
                  </label>
                </>
              )}

              <label>
                Email address
                <input required type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <label>
                Password
                <input required minLength={6} type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 6 characters" />
              </label>

              <button className="primary-btn" disabled={busy}>
                {busy ? 'Please wait…' : authMode === 'signup' ? 'Create account' : 'Sign in'} <span>→</span>
              </button>
            </form>

            <p className="switch-auth">
              {authMode === 'signup' ? 'Already have an account?' : 'New to FoodSaver?'}{' '}
              <button onClick={() => setAuthMode(authMode === 'signup' ? 'login' : 'signup')}>
                {authMode === 'signup' ? 'Sign in' : 'Create account'}
              </button>
            </p>
            <p className="tiny-note">By continuing, you agree to use FoodSaver responsibly and share accurate food and pickup information.</p>
          </div>
        </section>

        {notice && <div className="toast">{notice}</div>}
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#">
          <span className="brand-mark">🌿</span>
          <span>FoodSaver<small>COMMUNITY FOOD RESCUE</small></span>
        </a>

        <div className="side-label">WORKSPACE</div>
        <button className={`side-link ${activeTab === 'discover' ? 'active' : ''}`} onClick={() => setActiveTab('discover')}>⌕ <span>Discover food</span></button>
        <button className={`side-link ${activeTab === 'donations' ? 'active' : ''}`} onClick={() => setActiveTab('donations')}>♧ <span>My donations</span></button>
        <button className={`side-link ${activeTab === 'bookings' ? 'active' : ''}`} onClick={() => setActiveTab('bookings')}>▤ <span>Bookings & pickup</span></button>

        {profile.role === 'admin' && (
          <>
            <div className="side-label">MANAGEMENT</div>
            <button className={`side-link ${activeTab === 'admin' ? 'active' : ''}`} onClick={() => setActiveTab('admin')}>▦ <span>Admin dashboard</span></button>
          </>
        )}

        <div className="sidebar-bottom">
          <div className="profile-chip">
            <span className="avatar">{profile.full_name?.[0]?.toUpperCase() ?? 'F'}</span>
            <span><b>{profile.full_name}</b><small>{profile.role}</small></span>
          </div>
          <button className="signout" onClick={signOut}>↪ Sign out</button>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h1>
              {activeTab === 'discover' ? 'Discover good food' :
                activeTab === 'donations' ? 'My donations' :
                  activeTab === 'bookings' ? 'Bookings & pickup' : 'Admin overview'}
            </h1>
          </div>
          <div className="top-actions">
            <span className={`role-pill ${profile.role}`}>{profile.role}</span>
            {profile.role === 'donor' && (
              <button className="primary-btn compact" onClick={() => setShowListingForm(true)}>＋ Add food</button>
            )}
          </div>
        </header>

        {activeTab === 'discover' && (
          <>
            <div className="welcome-banner">
              <div>
                <p className="eyebrow">GOOD FOOD SHOULD NEVER GO TO WASTE</p>
                <h2>Find food worth<br /><em>sharing.</em></h2>
                <p>Browse fresh surplus food shared by your local community.</p>
              </div>
              <div className="banner-illustration">🥬<span>🍊</span><b>♡</b></div>
            </div>

            <div className="section-heading">
              <div><h2>Available near you</h2><p>Fresh listings from the FoodSaver community.</p></div>
              <input className="search-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search food or location…" />
            </div>

            {visibleListings.length ? (
              <div className="food-grid">
                {visibleListings.map(item => (
                  <article className="food-card" key={item.id}>
                    <div className="food-photo">🥗<span>AVAILABLE</span></div>
                    <div className="food-content">
                      <h3>{item.title}</h3>
                      <p>{item.description || 'Shared with care by a FoodSaver donor.'}</p>
                      <div className="food-meta">
                        <span>◉ {item.quantity} {item.unit}</span>
                        <span>⌖ {item.pickup_address}</span>
                        <span>◷ Pickup before {new Date(item.expiry_at).toLocaleString()}</span>
                      </div>
                      <button
                        className="outline-btn full"
                        disabled={busy || profile.role !== 'receiver' || item.donor_id === profile.id}
                        onClick={() => void bookFood(item)}
                      >
                        {profile.role !== 'receiver' ? 'Receivers only' : item.donor_id === profile.id ? 'Your donation' : 'Request this food →'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <span>🥕</span><h3>No food listings yet</h3>
                <p>When a donor shares food, it will appear here. Check back soon.</p>
              </div>
            )}
          </>
        )}

        {activeTab === 'donations' && (
          <>
            <div className="section-heading">
              <div>
                <h2>{profile.role === 'admin' ? 'All donations' : 'Your shared food'}</h2>
                <p>Manage available food and see its reservation status.</p>
              </div>
              {profile.role === 'donor' && (
                <button className="primary-btn compact" onClick={() => setShowListingForm(true)}>＋ Add food</button>
              )}
            </div>

            <div className="table-card">
              <div className="data-table">
                <div className="table-row table-head">
                  <span>FOOD</span><span>QUANTITY</span><span>PICKUP BY</span><span>STATUS</span>
                </div>
                {myDonations.map(item => (
                  <div className="table-row" key={item.id}>
                    <b>{item.title}</b>
                    <span>{item.quantity} {item.unit}</span>
                    <span>{new Date(item.expiry_at).toLocaleString()}</span>
                    <span className={`status ${item.status}`}>{item.status.replace('_', ' ')}</span>
                  </div>
                ))}
                {!myDonations.length && <div className="empty-inline">No donations to show yet.</div>}
              </div>
            </div>
          </>
        )}

        {activeTab === 'bookings' && (
          <>
            <div className="section-heading">
              <div><h2>Track your pickups</h2><p>Follow each request from confirmation to collection.</p></div>
            </div>

            <div className="booking-list">
              {myBookings.map(booking => {
                const latestUpdate = pickupUpdates.find(update => update.booking_id === booking.id);
                const progressIndex = bookingSteps.indexOf(booking.status);

                return (
                  <article className="booking-card" key={booking.id}>
                    <div className="booking-top">
                      <div>
                        <span className="eyebrow">BOOKING · {booking.id.slice(0, 8).toUpperCase()}</span>
                        <h3>{booking.donation?.title ?? 'Food reservation'}</h3>
                        <p>
                          {booking.quantity} {booking.donation?.unit ?? 'items'} · Pickup at {booking.donation?.pickup_address ?? 'address shared by donor'}
                        </p>
                      </div>
                      <span className={`status ${booking.status}`}>{statusLabel[booking.status]}</span>
                    </div>

                    <div className="progress-track">
                      {bookingSteps.map((step, index) => (
                        <div className={`progress-step ${progressIndex >= index ? 'done' : ''}`} key={step}>
                          <span>{progressIndex >= index ? '✓' : index + 1}</span>
                          <small>{statusLabel[step]}</small>
                        </div>
                      ))}
                    </div>

                    <div className="pickup-code">
                      <b>Pickup tracking</b>
                      <small>
                        {latestUpdate
                          ? `${latestUpdate.note || latestUpdate.status} · ${new Date(latestUpdate.created_at).toLocaleString()}`
                          : 'No pickup updates yet.'}
                      </small>
                    </div>

                    {profile.role === 'donor' && (
                      <div className="booking-actions">
                        {booking.status === 'requested' && (
                          <button className="primary-btn compact" disabled={busy} onClick={() => void updateBooking(booking, 'confirmed')}>Confirm request</button>
                        )}
                        {booking.status === 'confirmed' && (
                          <button className="primary-btn compact" disabled={busy} onClick={() => void updateBooking(booking, 'ready')}>Mark ready for pickup</button>
                        )}
                        {booking.status === 'ready' && (
                          <button className="primary-btn compact" disabled={busy} onClick={() => void updateBooking(booking, 'completed')}>Confirm handover</button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {!myBookings.length && (
                <div className="empty-state">
                  <span>📦</span><h3>No bookings yet</h3>
                  <p>Food requests and pickup updates will appear here.</p>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'admin' && profile.role === 'admin' && (
          <>
            <div className="stats-grid">
              <div className="stat-card"><span>Registered users</span><b>{profiles.length}</b></div>
              <div className="stat-card"><span>Food donations</span><b>{listings.length}</b></div>
              <div className="stat-card"><span>Booking requests</span><b>{bookings.length}</b></div>
              <div className="stat-card"><span>Completed pickups</span><b>{bookings.filter(b => b.status === 'completed').length}</b></div>
            </div>

            <div className="table-card">
              <h2>Community members</h2>
              <div className="data-table">
                <div className="table-row table-head">
                  <span>NAME</span><span>PHONE</span><span>ROLE</span><span>MEMBER ID</span>
                </div>
                {profiles.map(person => (
                  <div className="table-row" key={person.id}>
                    <b>{person.full_name}</b>
                    <span>{person.phone || '—'}</span>
                    <span className="status">{person.role}</span>
                    <span>{person.id.slice(0, 8)}</span>
                  </div>
                ))}
              </div>
              <p className="admin-note">Admin access is granted manually in Supabase. Users cannot assign themselves the admin role.</p>
            </div>
          </>
        )}
      </main>

      {showListingForm && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setShowListingForm(false); }}>
          <form className="modal-card stack-form" onSubmit={createListing}>
            <div className="modal-heading">
              <div><p className="eyebrow">COMMUNITY FOOD SHARING</p><h2>Share a food listing</h2></div>
              <button type="button" className="close-btn" onClick={() => setShowListingForm(false)}>×</button>
            </div>

            <label>Food name
              <input required value={foodForm.title} onChange={e => setFoodForm({ ...foodForm, title: e.target.value })} placeholder="e.g. Fresh vegetable meals" />
            </label>

            <label>Description
              <textarea value={foodForm.description} onChange={e => setFoodForm({ ...foodForm, description: e.target.value })} placeholder="Ingredients, preparation time, dietary details…" />
            </label>

            <label>Category
              <select value={foodForm.category} onChange={e => setFoodForm({ ...foodForm, category: e.target.value })}>
                <option>Other</option><option>Meals</option><option>Fruits</option><option>Vegetables</option><option>Bakery</option><option>Groceries</option>
              </select>
            </label>

            <div className="form-split">
              <label>Quantity
                <input required type="number" min="1" step="1" value={foodForm.quantity} onChange={e => setFoodForm({ ...foodForm, quantity: e.target.value })} />
              </label>
              <label>Unit
                <select value={foodForm.unit} onChange={e => setFoodForm({ ...foodForm, unit: e.target.value })}>
                  <option>portions</option><option>packets</option><option>kg</option><option>boxes</option><option>items</option>
                </select>
              </label>
            </div>

            <label>Pickup address
              <input required value={foodForm.pickup_address} onChange={e => setFoodForm({ ...foodForm, pickup_address: e.target.value })} placeholder="Street, area, city" />
            </label>

            <label>Pickup before
              <input required type="datetime-local" min={new Date().toISOString().slice(0, 16)} value={foodForm.pickup_before} onChange={e => setFoodForm({ ...foodForm, pickup_before: e.target.value })} />
            </label>

            <button className="primary-btn" disabled={busy}>{busy ? 'Publishing…' : 'Publish donation →'}</button>
          </form>
        </div>
      )}

      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}

export default App;
