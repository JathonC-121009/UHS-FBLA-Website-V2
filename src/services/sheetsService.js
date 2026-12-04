/**
 * Fetch student standings from the public Google Sheet.
 * The deployed Cloud Function is kept as a first choice for backward compatibility,
 * but direct Sheets access keeps points visible if the function is unavailable.
 */

function convertNameFormat(nameStr) {
  if (!nameStr || typeof nameStr !== 'string') return ''
  const parts = nameStr.split(',').map((part) => part.trim())
  if (parts.length === 2) return `${parts[1]} ${parts[0]}`
  return nameStr
}

async function fetchFromSheetsApi() {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY
  const spreadsheetId = import.meta.env.VITE_GOOGLE_SHEET_ID

  if (!apiKey || !spreadsheetId) {
    throw new Error('Google Sheets configuration is missing')
  }

  const range = encodeURIComponent('Yearly Tracker!B2:D')
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?key=${encodeURIComponent(apiKey)}`,
  )

  if (!response.ok) {
    throw new Error(`Google Sheets API error: ${response.status}`)
  }

  const result = await response.json()
  return (result.values || [])
    .filter((row) => row[0] && row[1] && row[2])
    .map((row) => ({
      name: convertNameFormat(row[0]),
      totalPoints: parseInt(row[1], 10) || 0,
      monthlyPoints: parseInt(row[2], 10) || 0,
    }))
    .filter((student) => student.name)
}

export async function fetchStudentData() {
  try {
    const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID

    if (projectId) {
      const region = 'us-central1'
      const response = await fetch(
        `https://${region}-${projectId}.cloudfunctions.net/getStudentData`,
        { method: 'GET' },
      )

      if (response.ok) {
        const result = await response.json()
        if (result.success) return result.data
      }
    }
  } catch (error) {
    console.warn('Cloud Function unavailable, reading the public sheet directly:', error)
  }

  return fetchFromSheetsApi()
}
