import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { api } from '../utils/api'
import { useAuth } from '../contexts/AuthContext'
import AppShell from '../components/AppShell'
import { Icon } from '../components/Icon'
import PlaceAutocomplete from '../components/PlaceAutocomplete'
import './pages.scss'

export default function CreateTrip() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()

  // Arriving from Compass's "Convert to trip" passes along whatever it
  // could pull out of the conversation — still just a starting point the
  // traveler reviews and can change, same as any other prefilled form.
  const prefill = location.state?.prefill
  const sourceDraftId = location.state?.sourceDraftId

  const [name, setName] = useState(prefill?.name || '')
  const [destination, setDestination] = useState(prefill?.destination || '')
  const [startDate, setStartDate] = useState(prefill?.startDate || '')
  const [endDate, setEndDate] = useState(prefill?.endDate || '')
  const [tripType, setTripType] = useState(prefill?.tripType || '')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const res = await api.post('/trips', {
        name,
        destination,
        startDate,
        endDate,
        displayName: user?.displayName,
        tripType: tripType || undefined,
      })
      // Best-effort — this just marks the source conversation as spoken
      // for so Compass stops offering to resume or continue it; the trip
      // itself is already created either way.
      if (sourceDraftId) {
        try {
          await api.post(`/drafts/${sourceDraftId}/convert`, { tripId: res.trip.tripId })
        } catch {
          // best-effort
        }
      }
      navigate(`/trip/${res.trip.tripId}/preferences`, { replace: true })
    } catch (err) {
      setError(err.message || 'Could not create the trip.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AppShell
      actions={
        <Link className="btn ghost small" to="/">
          <Icon name="compass" />
          Dashboard
        </Link>
      }
    >
      <div className="page-head">
        <h1>New trip</h1>
      </div>

      {prefill && (
        <div className="notice-banner" style={{ maxWidth: 460 }}>
          <Icon name="sparkle" />
          Pre-filled from your Compass conversation — review the details below before creating.
        </div>
      )}

      <form className="panel glass" style={{ maxWidth: 460 }} onSubmit={handleSubmit}>
        {error && <div className="error-banner">{error}</div>}
        <div className="field">
          <label htmlFor="name">Trip name</label>
          <div className="field-input">
            <Icon name="flag" />
            <input
              id="name"
              required
              placeholder="e.g. Bali w/ Crew"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="destination">Destination</label>
          <PlaceAutocomplete
            id="destination"
            required
            placeholder="e.g. Bali, Indonesia"
            value={destination}
            onChange={setDestination}
          />
        </div>
        <div className="row2">
          <div className="field">
            <label htmlFor="start">Start date</label>
            <div className="field-input">
              <Icon name="calendar" />
              <input
                id="start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="end">End date</label>
            <div className="field-input">
              <Icon name="calendar" />
              <input id="end" type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="field">
          <label htmlFor="tripType">What kind of trip is this?</label>
          <div className="chip-grid" id="tripType">
            {[
              { value: 'business', label: 'Business' },
              { value: 'leisure', label: 'Leisure' },
              { value: 'friends', label: 'Friends' },
              { value: 'family', label: 'Family' },
              { value: 'date', label: 'Date' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="chip"
                aria-pressed={tripType === opt.value}
                onClick={() => setTripType((t) => (t === opt.value ? '' : opt.value))}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <button className="btn accent" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating…' : 'Create trip'}
          <Icon name="plane" />
        </button>
      </form>
    </AppShell>
  )
}
