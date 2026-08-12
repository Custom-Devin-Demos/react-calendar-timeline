import { SUPPORTED_TIMEZONES } from '../../../src/demo/restaurant/hours'

export interface TimezoneSelectProps {
  value: string
  onChange: (timezone: string) => void
  id?: string
  label?: string
  className?: string
}

export default function TimezoneSelect({ value, onChange, id = 'timezone-select', label = 'Timezone', className }: TimezoneSelectProps) {
  const options = SUPPORTED_TIMEZONES.includes(value) ? SUPPORTED_TIMEZONES : [value, ...SUPPORTED_TIMEZONES]

  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <label htmlFor={id} style={{ fontSize: 12, fontWeight: 600 }}>
        {label}
      </label>
      <select id={id} value={value} onChange={event => onChange(event.target.value)} style={{ fontSize: 12, padding: '2px 4px' }}>
        {options.map(timezone => (
          <option key={timezone} value={timezone}>
            {timezone}
          </option>
        ))}
      </select>
    </span>
  )
}
