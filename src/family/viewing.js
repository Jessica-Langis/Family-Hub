// The week being looked at, when it isn't this one: what Add defaults to
let weekStart = ''
export const setViewedWeek = date => { weekStart = date }
export const viewedDay = route => (route === 'week' ? weekStart : '')
