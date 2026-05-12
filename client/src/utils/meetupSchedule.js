const pad = (value) => String(value).padStart(2, '0');

export const toDatetimeLocalValue = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  return [
    value.getFullYear(),
    pad(value.getMonth() + 1),
    pad(value.getDate())
  ].join('-') + `T${pad(value.getHours())}:${pad(value.getMinutes())}`;
};

export const defaultMeetupForm = (now = new Date()) => ({
  scheduled_time: toDatetimeLocalValue(new Date(now.getTime() + 60 * 60 * 1000)),
  location_note: ''
});

export const meetupScheduleError = ({ scheduled_time, location_note } = {}, now = new Date()) => {
  if (!scheduled_time) return 'Meetup time is required';
  const scheduled = new Date(scheduled_time);
  if (Number.isNaN(scheduled.getTime())) return 'Meetup time is invalid';
  if (scheduled.getTime() <= now.getTime()) return 'Meetup time must be in the future';
  if (String(location_note || '').trim().length < 4) return 'Meetup location is required';
  return '';
};

export const buildMeetupPayload = (form) => ({
  scheduled_time: new Date(form.scheduled_time).toISOString(),
  location_note: String(form.location_note || '').trim()
});
