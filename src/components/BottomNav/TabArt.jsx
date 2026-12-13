// Small, self-contained illustrations. The same outline and shadow connect
// the six objects, while their colors stay recognizable across seasons.
const art = {
  glance: <>
    <path fill="#b66145" d="M24 7h5v12h-5z" />
    <path fill="#f8edcc" d="M5 18 18 7l13 11v16H5z" />
    <path fill="#759b83" d="M23 15l8 3v16h-8z" />
    <path fill="#426587" d="m2 18 16-14 16 14-3 3L18 10 5 21z" />
    <path fill="#b76544" d="M11 34V23h7v11" />
    <path fill="#ffcf6d" d="M21 21h5v6h-5z" />
    <path fill="#448a71" d="m32 17-5 9h2l-5 8h15l-5-8h2z" />
  </>,
  recipes: <>
    <path fill="none" d="M13 10c-5-4 3-4 0-8m13 8c-4-4 4-4 1-8" />
    <path fill="#b75542" d="M3 19h34v4H3z" />
    <path fill="#e48054" d="M7 16h26v11q0 7-7 7H14q-7 0-7-7z" />
    <path fill="#b24e3a" stroke="none" d="M8 20h24v7c0 4-2 6-6 6h-4q6-1 6-8v-4H8z" />
    <path fill="#e4ae56" d="M17 13V9h6v4" />
    <path fill="#ffd897" d="M5 18q1-6 15-6t15 6z" />
    <path d="M12 23v4" stroke="#ffe5c3" />
  </>,
  unwind: <>
    <path fill="#dda553" d="M3 12q0-3 3-3h8l4 4h16q3 0 3 3v16H3z" />
    <path fill="#d0e7e2" d="m7 8 17-4 5 21-17 4z" />
    <path fill="#fff9e5" d="m15 6 19 3-3 20-19-3z" />
    <path d="m19 12 10 1.5m-11 3 6 1" />
    <path fill="#579a99" d="M2 21h12l2 4h8l2-4h12l-2 11q0 3-3 3H7q-3 0-3-3z" />
    <path d="M15 30h10" stroke="#e5f1d8" />
  </>,
  outings: <>
    <circle cx="28" cy="11" r="7" fill="#ffcb68" />
    <path fill="#7195b6" d="M2 32 16 7l7 13 4-5 11 17z" />
    <path fill="#fff9ed" d="m10 18 6-11 6 11-4-1-2 3-3-3z" />
    <path fill="#7eac7e" d="M2 32q10-8 20-4t16 4q-10 7-36 0Z" />
    <path fill="#40836e" d="m31 18-5 8h2l-5 7h15l-5-7h2z" />
  </>,
  wishlists: <>
    <path fill="#ed9c92" d="M6 18h28v16H6z" />
    <path fill="#d36668" stroke="none" d="M7 19h26v14h-5V23H7z" />
    <path fill="#f6bf63" d="M20 13C1 16 5 2 12 5q5 1 8 8Zm0 0C39 16 35 2 28 5q-5 1-8 8Z" />
    <rect x="3" y="13" width="34" height="7" rx="2" fill="#da6671" />
    <path fill="#ffda81" d="M17 13h6v21h-6z" />
  </>,
  wrestling: <>
    <path fill="#8571b7" d="M4 5h10l9 15-7 4z" />
    <path fill="#a796d8" d="M36 5H26l-9 15 7 4z" />
    <path stroke="#eee5ff" d="m10 8 4 6m16-6-4 6" />
    <circle cx="20" cy="25" r="12" fill="#e39b42" />
    <circle cx="20" cy="25" r="9" fill="#ffdb74" stroke="none" />
    <path fill="#a5632a" stroke="none" d="m20 18 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1z" />
  </>,
}

export default function TabArt({ id }) {
  return (
    <svg className="nav-art" viewBox="0 0 40 40" stroke="#243b50" strokeWidth="1.8"
      strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {art[id]}
    </svg>
  )
}
