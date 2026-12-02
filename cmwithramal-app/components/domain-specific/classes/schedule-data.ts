export type BatchType = "2026 A/L" | "2027 A/L" | "Revision & Paper";
export type ClassMode = "Physical" | "Online Live";
export type InstituteLogoKey = "rotary" | "susipvan" | "apex" | "online";

export interface ClassSession {
  id: string;
  batch: BatchType;
  title: string;
  mode: ClassMode;
  day: string;
  time: string;
  hall: string;
  medium: "Sinhala" | "English" | "Sinhala & English";
}

export interface InstituteVenue {
  id: string;
  name: string;
  shortName: string;
  city: string;
  logoKey: InstituteLogoKey;
  accentColor: string;
  address: string;
  landmark: string;
  phone: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  mapsQuery: string;
  isOnlineOnly?: boolean;
  sessions: ClassSession[];
}

export const INSTITUTES: InstituteVenue[] = [
  {
    id: "rotary-nugegoda",
    name: "Rotary Hall Institute",
    shortName: "Rotary · Nugegoda",
    city: "Nugegoda",
    logoKey: "rotary",
    accentColor: "#6366f1",
    address: "No. 42, High Level Road, Nugegoda",
    landmark: "2 min walk from Nugegoda Flyover · Bus & Railway access",
    phone: "+94 11 285 0000",
    coordinates: { lat: 6.8649, lng: 79.8997 },
    mapsQuery: "Nugegoda,Sri+Lanka",
    sessions: [
      {
        id: "rot-2027-theory",
        batch: "2027 A/L",
        title: "Pure & Applied Combined Maths — Theory",
        mode: "Physical",
        day: "Saturday",
        time: "8:00 AM – 11:30 AM",
        hall: "Main Auditorium (Hall A)",
        medium: "Sinhala",
      },
      {
        id: "rot-2026-rev",
        batch: "Revision & Paper",
        title: "2026 A/L Full Syllabus Revision & Paper Clinic",
        mode: "Physical",
        day: "Sunday",
        time: "1:30 PM – 5:30 PM",
        hall: "Lecture Hall B",
        medium: "Sinhala",
      },
    ],
  },
  {
    id: "susipvan-gampaha",
    name: "Susipvan Higher Education",
    shortName: "Susipvan · Gampaha",
    city: "Gampaha",
    logoKey: "susipvan",
    accentColor: "#0ea5e9",
    address: "No. 18, Bauddhaloka Mawatha, Gampaha",
    landmark: "Opposite Gampaha Public Library · Dedicated student parking",
    phone: "+94 33 222 0000",
    coordinates: { lat: 7.0917, lng: 79.9956 },
    mapsQuery: "Gampaha,Sri+Lanka",
    sessions: [
      {
        id: "sus-2027-theory",
        batch: "2027 A/L",
        title: "2027 A/L Combined Maths — Theory",
        mode: "Physical",
        day: "Sunday",
        time: "8:00 AM – 11:30 AM",
        hall: "Level 2 · Hall 01",
        medium: "Sinhala",
      },
      {
        id: "sus-2026-theory",
        batch: "2026 A/L",
        title: "2026 A/L Applied Mechanics & Calculus",
        mode: "Physical",
        day: "Wednesday",
        time: "3:00 PM – 6:30 PM",
        hall: "Hall 04",
        medium: "Sinhala",
      },
    ],
  },
  {
    id: "apex-kandy",
    name: "Apex Academy of Science",
    shortName: "Apex · Kandy",
    city: "Kandy",
    logoKey: "apex",
    accentColor: "#f59e0b",
    address: "No. 115, Peradeniya Road, Kandy",
    landmark: "Near William Gopallawa Mawatha Junction",
    phone: "+94 81 223 0000",
    coordinates: { lat: 7.2845, lng: 80.6258 },
    mapsQuery: "Peradeniya+Road,Kandy,Sri+Lanka",
    sessions: [
      {
        id: "apx-2027-theory",
        batch: "2027 A/L",
        title: "2027 A/L Pure & Applied — Theory",
        mode: "Physical",
        day: "Thursday",
        time: "3:00 PM – 6:30 PM",
        hall: "Room 202 (AC)",
        medium: "English",
      },
      {
        id: "apx-2026-paper",
        batch: "Revision & Paper",
        title: "2026 A/L Timed Past Paper & Marking Lab",
        mode: "Physical",
        day: "Friday",
        time: "2:30 PM – 6:00 PM",
        hall: "Auditorium 01",
        medium: "Sinhala & English",
      },
    ],
  },
  {
    id: "cm-online-studio",
    name: "CMwithRamal Online Studio",
    shortName: "Online · Islandwide",
    city: "Online",
    logoKey: "online",
    accentColor: "#10b981",
    address: "Zoom Live Classroom + CMwithRamal LMS Portal",
    landmark: "HD live stream, interactive whiteboard & 30-day replay access",
    phone: "+94 77 000 0000",
    coordinates: { lat: 6.9271, lng: 79.8612 },
    mapsQuery: "Colombo,Sri+Lanka",
    isOnlineOnly: true,
    sessions: [
      {
        id: "onl-2027-live",
        batch: "2027 A/L",
        title: "Islandwide Live Theory + Interactive Math Lab",
        mode: "Online Live",
        day: "Tuesday",
        time: "7:00 PM – 9:30 PM",
        hall: "Zoom Room 01 + LMS",
        medium: "Sinhala & English",
      },
      {
        id: "onl-2026-clinic",
        batch: "2026 A/L",
        title: "Night Past-Paper Clinic & Doubt Clearing",
        mode: "Online Live",
        day: "Saturday",
        time: "7:30 PM – 10:00 PM",
        hall: "Zoom Room 02 + LMS",
        medium: "Sinhala & English",
      },
    ],
  },
];

export const DAYS_ORDER = [
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;
