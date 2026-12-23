export const skies = {
  auto: 'Auto',
  sunny: 'Sunny',
  rain: 'Rain',
  snow: 'Snow',
  sunset: 'Sunset',
  night: 'Night',
};
export type Weather = keyof typeof skies;
export const weatherKey = 'city2027:weather';
export function weatherChoice(value: string | null): Weather {
  return value && Object.hasOwn(skies, value) ? (value as Weather) : 'auto';
}
export function climate(weather: Weather, now: Date, dream = false) {
  const auto = weather === 'auto',
    hour = now.getHours();
  const snow = auto ? dream || now.getMonth() === 11 : weather === 'snow';
  return {
    weather,
    snow,
    night: auto ? dream || hour >= 19 || hour < 6 : weather === 'night',
    sunset: auto ? !dream && hour >= 17 && hour < 19 : weather === 'sunset',
    rain: auto ? !snow && now.getDate() % 5 === 0 : weather === 'rain',
    season: auto ? Math.floor(((now.getMonth() + 1) % 12) / 3) : weather === 'sunset' ? 3 : weather === 'snow' ? 0 : 1,
  };
}
export function skySelect() {
  return `<select class="weather world-style" aria-label="Weather" title="Weather">${Object.entries(skies)
    .map(([id, name]) => `<option value="${id}">${name}</option>`)
    .join('')}</select>`;
}
