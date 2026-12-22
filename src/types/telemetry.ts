export interface WeatherData {
  source: string;
  keyConfigured: boolean;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeedKmh: number;
  condition: string;
  description: string;
  rainMm1h: number;
  precipitationProbability: number;
  updatedAt: string;
}

export interface AqiStation {
  uid: string | number;
  name: string;
  lat: number;
  lon: number;
  aqi: number;
}

export interface AqiData {
  source: string;
  keyConfigured: boolean;
  aqi: number;
  dominantPollutant: string;
  stationName: string;
  pm25: number | null;
  pm10: number | null;
  stations: AqiStation[];
  updatedAt: string;
}

export interface ApiHealth {
  status: string;
  timestamp: string;
  keys: {
    tomtom: boolean;
    openweather: boolean;
    waqi: boolean;
  };
}

export interface LayerState {
  traffic: boolean;
  aqi: boolean;
  weather: boolean;
  zones: boolean;
}
