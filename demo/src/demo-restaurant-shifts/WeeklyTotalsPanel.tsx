import { weekDayKeys, weeklyHoursByEmployee } from '../../../src/demo/restaurant/hours'
import type { Employee, Shift } from '../../../src/demo/restaurant/types'

export interface WeeklyTotalsPanelProps {
  employees: Employee[]
  shifts: Shift[]
  weekStartMs: number
  timezone: string
  className?: string
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function formatHours(hours: number): string {
  return hours === 0 ? '–' : `${hours}`
}

export default function WeeklyTotalsPanel({ employees, shifts, weekStartMs, timezone, className }: WeeklyTotalsPanelProps) {
  const totals = weeklyHoursByEmployee(shifts, employees, weekStartMs, timezone)
  const dayKeys = weekDayKeys(weekStartMs, timezone)
  const scheduledHours = totals.reduce((sum, row) => sum + row.totalHours, 0)
  const overtimeTotal = totals.reduce((sum, row) => sum + row.overtimeHours, 0)

  return (
    <div className={className} style={{ fontFamily: 'sans-serif', fontSize: 12, border: '1px solid #ddd', borderRadius: 4, padding: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <strong style={{ fontSize: 13 }}>
          Weekly hours · {dayKeys[0]} – {dayKeys[dayKeys.length - 1]}
        </strong>
        <span style={{ color: '#666' }}>{timezone}</span>
      </div>

      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', padding: '4px 6px', borderBottom: '1px solid #ddd' }}>Employee</th>
            {dayKeys.map((dayKey, index) => (
              <th key={dayKey} style={{ textAlign: 'right', padding: '4px 6px', borderBottom: '1px solid #ddd', color: '#666' }} title={dayKey}>
                {DAY_LABELS[index]}
              </th>
            ))}
            <th style={{ textAlign: 'right', padding: '4px 6px', borderBottom: '1px solid #ddd' }}>Total</th>
            <th style={{ textAlign: 'right', padding: '4px 6px', borderBottom: '1px solid #ddd' }}>OT</th>
          </tr>
        </thead>
        <tbody>
          {totals.map(row => {
            const employee = employees.find(candidate => candidate.id === row.employeeId)
            const isOvertime = row.overtimeHours > 0
            return (
              <tr key={row.employeeId} style={{ background: isOvertime ? '#fff4f4' : undefined }}>
                <td style={{ padding: '4px 6px', borderBottom: '1px solid #f0f0f0', whiteSpace: 'nowrap' }}>
                  {employee?.name ?? row.employeeId}
                  {employee ? <span style={{ color: '#888' }}> · {employee.role}</span> : null}
                </td>
                {dayKeys.map(dayKey => (
                  <td key={dayKey} style={{ padding: '4px 6px', textAlign: 'right', borderBottom: '1px solid #f0f0f0', color: '#444' }}>
                    {formatHours(row.hoursByDay[dayKey] ?? 0)}
                  </td>
                ))}
                <td style={{ padding: '4px 6px', textAlign: 'right', borderBottom: '1px solid #f0f0f0', fontWeight: 600 }}>{row.totalHours}</td>
                <td
                  style={{
                    padding: '4px 6px',
                    textAlign: 'right',
                    borderBottom: '1px solid #f0f0f0',
                    fontWeight: 600,
                    color: isOvertime ? '#c0261c' : '#999',
                  }}
                >
                  {isOvertime ? `+${row.overtimeHours}` : '–'}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <td style={{ padding: '6px', fontWeight: 600 }}>All employees</td>
            <td colSpan={7} />
            <td style={{ padding: '6px', textAlign: 'right', fontWeight: 600 }}>{Math.round(scheduledHours * 100) / 100}</td>
            <td style={{ padding: '6px', textAlign: 'right', fontWeight: 600, color: overtimeTotal > 0 ? '#c0261c' : '#999' }}>
              {overtimeTotal > 0 ? `+${Math.round(overtimeTotal * 100) / 100}` : '–'}
            </td>
          </tr>
        </tfoot>
      </table>

      <p style={{ margin: '8px 0 0', color: '#777' }}>
        The payroll week is Monday 00:00 – Monday 00:00 wall-clock in {timezone}, so switching timezone moves the
        window and hours falling outside it are not counted.
      </p>
    </div>
  )
}
