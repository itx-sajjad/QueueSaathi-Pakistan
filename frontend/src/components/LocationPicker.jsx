import { useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import Button from './ui/Button';
import { Select } from './ui/Form';
import { Alert } from './ui/Feedback';

/**
 * Location is optional. GPS permission is requested ONLY when the user presses the button.
 * Manual city/area selection is always available as an alternative.
 */
export default function LocationPicker({ areas, value, onChange }) {
  const [status, setStatus] = useState(null);
  const cities = [...new Set(areas.map((a) => a.city))];
  const useGps = () => {
    if (!('geolocation' in navigator)) { setStatus('Your browser does not support location. Please choose an area instead.'); return; }
    setStatus('Waiting for permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setStatus(null); onChange({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6), areaId: '' }); },
      (err) => setStatus(err.code === 1 ? 'Location permission was denied. You can still pick your city and area below.' : 'Could not detect your location. Please choose an area instead.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <Button type="button" variant="secondary" icon={LocateFixed} onClick={useGps}>Use my current location</Button>
        <span className="pb-2 text-sm text-slate-400">or</span>
        <div className="min-w-48 flex-1">
          <Select label="Choose city & area" value={value.areaId || ''} onChange={(e) => onChange({ areaId: e.target.value, lat: '', lng: '' })}>
            <option value="">Anywhere (no location)</option>
            {cities.map((c) => <optgroup key={c} label={c}>{areas.filter((a) => a.city === c).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>)}
          </Select>
        </div>
      </div>
      {value.lat && <p className="flex items-center gap-2 text-sm text-emerald-700"><MapPin className="h-4 w-4" />Using your current location <button type="button" className="text-slate-500 underline" onClick={() => onChange({ lat: '', lng: '' })}>clear</button></p>}
      {status && <Alert tone="warn">{status}</Alert>}
    </div>
  );
}
