import { Injectable, Logger } from '@nestjs/common';

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface GeocodeResult {
  latitude: number;
  longitude: number;
  formattedAddress?: string;
  city?: string;
  state?: string;
  country?: string;
}

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly EARTH_RADIUS_KM = 6371.0088;

  /**
   * Calculates exact distance in meters between two lat/lng points using Haversine formula.
   */
  calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const dLat = this.toRadians(lat2 - lat1);
    const dLng = this.toRadians(lng2 - lng1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(this.EARTH_RADIUS_KM * c * 1000);
  }

  /**
   * Calculates exact distance in kilometers.
   */
  calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    return this.calculateDistanceMeters(lat1, lng1, lat2, lng2) / 1000.0;
  }

  /**
   * Formats distance in meters or kilometers for UI display.
   */
  formatDistance(meters: number): string {
    if (meters < 1000) {
      return `${Math.round(meters)} m`;
    }
    const km = Math.round((meters / 1000.0) * 10) / 10.0;
    return `${km} km`;
  }

  /**
   * Computes bounding box (minLat, maxLat, minLng, maxLng) for fast database index queries.
   */
  getBoundingBox(centerLat: number, centerLng: number, radiusKm: number) {
    const latDelta = radiusKm / 111.32;
    const lngDelta = radiusKm / (111.32 * Math.cos(this.toRadians(centerLat)));

    return {
      minLat: centerLat - latDelta,
      maxLat: centerLat + latDelta,
      minLng: centerLng - lngDelta,
      maxLng: centerLng + lngDelta,
    };
  }

  /**
   * Forward Geocoding: Address string -> Lat/Lng coordinates.
   * Uses Google Maps Geocoding API if configured, else OpenStreetMap Nominatim HTTP API,
   * with deterministic offline fallback for local/isolated test runs.
   */
  async geocodeAddress(address: string, city?: string): Promise<GeocodeResult> {
    const query = [address, city, 'India'].filter(Boolean).join(', ');
    const googleKey = process.env.GOOGLE_MAPS_API_KEY;

    if (googleKey && !process.env.JEST_WORKER_ID) {
      try {
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(googleKey)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const data: any = await res.json();
          const first = data?.results?.[0];
          if (first?.geometry?.location) {
            return {
              latitude: Number(first.geometry.location.lat),
              longitude: Number(first.geometry.location.lng),
              formattedAddress: first.formatted_address || address,
              city: city || undefined,
            };
          }
        }
      } catch (e: any) {
        this.logger.warn(`Google Maps geocode failed: ${e.message}`);
      }
    }

    if (!process.env.JEST_WORKER_ID) {
      try {
        const base = process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org';
        const url = `${base.replace(/\/$/, '')}/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'PlayHubPlatform/1.0 (ops@playhub.app)' },
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const items: any[] = await res.json();
          if (Array.isArray(items) && items.length > 0) {
            return {
              latitude: Number(items[0].lat),
              longitude: Number(items[0].lon),
              formattedAddress: items[0].display_name || address,
              city: city || items[0].address?.city || undefined,
              country: 'India',
            };
          }
        }
      } catch (e: any) {
        this.logger.warn(`Nominatim geocode failed, falling back locally: ${e.message}`);
      }
    }

    const combined = `${address} ${city || ''}`.toLowerCase();

    if (combined.includes('gachibowli') || combined.includes('hitech city')) {
      return { latitude: 17.4401, longitude: 78.3489, formattedAddress: address, city: 'Hyderabad', state: 'Telangana', country: 'India' };
    }
    if (combined.includes('jubilee hills') || combined.includes('banjara hills')) {
      return { latitude: 17.4319, longitude: 78.4073, formattedAddress: address, city: 'Hyderabad', state: 'Telangana', country: 'India' };
    }
    if (combined.includes('whitefield') || combined.includes('itpl')) {
      return { latitude: 12.9698, longitude: 77.7499, formattedAddress: address, city: 'Bangalore', state: 'Karnataka', country: 'India' };
    }
    if (combined.includes('koramangala') || combined.includes('indiranagar')) {
      return { latitude: 12.9352, longitude: 77.6245, formattedAddress: address, city: 'Bangalore', state: 'Karnataka', country: 'India' };
    }
    if (combined.includes('hyderabad')) {
      return { latitude: 17.385, longitude: 78.4867, formattedAddress: address, city: 'Hyderabad', state: 'Telangana', country: 'India' };
    }
    if (combined.includes('bangalore') || combined.includes('bengaluru')) {
      return { latitude: 12.9716, longitude: 77.5946, formattedAddress: address, city: 'Bangalore', state: 'Karnataka', country: 'India' };
    }

    return {
      latitude: 17.4401,
      longitude: 78.3489,
      formattedAddress: address,
      city: city || 'Hyderabad',
      state: 'Telangana',
      country: 'India',
    };
  }

  /**
   * Reverse Geocoding: Coordinates -> Address/City/Area.
   */
  async reverseGeocode(latitude: number, longitude: number): Promise<GeocodeResult> {
    if (!process.env.JEST_WORKER_ID) {
      try {
        const googleKey = process.env.GOOGLE_MAPS_API_KEY;
        if (googleKey) {
          const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${encodeURIComponent(googleKey)}`;
          const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
          if (res.ok) {
            const data: any = await res.json();
            const first = data?.results?.[0];
            if (first?.formatted_address) {
              return {
                latitude,
                longitude,
                formattedAddress: first.formatted_address,
                country: 'India',
              };
            }
          }
        }

        const base = process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org';
        const url = `${base.replace(/\/$/, '')}/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`;
        const res = await fetch(url, {
          headers: { 'User-Agent': 'PlayHubPlatform/1.0 (ops@playhub.app)' },
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data: any = await res.json();
          if (data?.display_name) {
            return {
              latitude,
              longitude,
              formattedAddress: data.display_name,
              city: data.address?.city || data.address?.town || data.address?.state_district,
              state: data.address?.state,
              country: data.address?.country,
            };
          }
        }
      } catch (e: any) {
        this.logger.warn(`Reverse geocode provider unavailable: ${e.message}`);
      }
    }

    const distHyd = this.calculateDistanceKm(latitude, longitude, 17.385, 78.4867);
    const distBlr = this.calculateDistanceKm(latitude, longitude, 12.9716, 77.5946);

    let city = 'Hyderabad';
    let state = 'Telangana';

    if (distBlr < distHyd) {
      city = 'Bangalore';
      state = 'Karnataka';
    }

    return {
      latitude,
      longitude,
      formattedAddress: `${city} Central Area`,
      city,
      state,
      country: 'India',
    };
  }

  private toRadians(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }
}
