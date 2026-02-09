import { useState, useRef, useEffect } from 'react';
import { ImagePlus, X, Loader2, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

interface LocationData {
  latitude: number;
  longitude: number;
  locationName?: string;
}

interface ImageUploaderProps {
  onUploadComplete: (imageUrl: string, location?: LocationData) => void;
  disabled?: boolean;
}

const ImageUploader = ({ onUploadComplete, disabled }: ImageUploaderProps) => {
  const { user } = useAuth();
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [location, setLocation] = useState<LocationData | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get location when component mounts or when a file is selected
  const getLocation = async () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported on this device');
      return;
    }

    setGettingLocation(true);

    // Check permission state first on supported browsers
    if (navigator.permissions) {
      try {
        const permissionStatus = await navigator.permissions.query({ name: 'geolocation' });
        if (permissionStatus.state === 'denied') {
          toast.error('Location access denied. Please enable location in your browser settings.');
          setGettingLocation(false);
          return;
        }
      } catch (e) {
        // Some browsers don't support permissions API, continue anyway
        console.log('Permissions API not supported:', e);
      }
    }

    // Use watchPosition for better mobile support, then clear after first result
    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        navigator.geolocation.clearWatch(watchId);
        
        const { latitude, longitude } = position.coords;
        
        // Try to get location name via reverse geocoding
        let locationName = '';
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { 'User-Agent': 'FieldComm App' } }
          );
          const data = await response.json();
          locationName = data.display_name?.split(',').slice(0, 3).join(', ') || '';
        } catch (error) {
          console.log('Reverse geocoding failed:', error);
        }

        setLocation({ latitude, longitude, locationName });
        setGettingLocation(false);
      },
      (error) => {
        console.error('Location error:', error);
        let message = 'Could not get location';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location permission denied. Please allow location access.';
            break;
          case error.POSITION_UNAVAILABLE:
            message = 'Location unavailable. Please check GPS is enabled.';
            break;
          case error.TIMEOUT:
            message = 'Location request timed out. Try again.';
            break;
        }
        toast.error(message);
        setGettingLocation(false);
      },
      { 
        enableHighAccuracy: true, 
        timeout: 30000, // Longer timeout for mobile GPS
        maximumAge: 60000 // Accept cached position up to 1 minute old
      }
    );

    // Fallback timeout in case watchPosition hangs
    setTimeout(() => {
      if (gettingLocation) {
        navigator.geolocation.clearWatch(watchId);
        setGettingLocation(false);
        toast.error('Location request timed out. Tap "Add Location" to retry.');
      }
    }, 35000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Get location when file is selected
    getLocation();
  };

  const uploadImage = async () => {
    if (!preview || !user) return;

    const file = fileInputRef.current?.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('chat-images')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat-images')
        .getPublicUrl(fileName);

      onUploadComplete(publicUrl, location || undefined);
      setPreview(null);
      setLocation(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const cancelUpload = () => {
    setPreview(null);
    setLocation(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || uploading}
      />

      {preview ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-border">
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1">
              {gettingLocation ? (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Getting location...
                </div>
              ) : location ? (
                <div className="flex items-center gap-1 text-xs text-success">
                  <MapPin className="w-3 h-3" />
                  <span className="truncate max-w-[150px]">
                    {location.locationName || `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`}
                  </span>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={getLocation}
                  className="text-xs h-6 px-2"
                >
                  <MapPin className="w-3 h-3 mr-1" />
                  Add Location
                </Button>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={cancelUpload}
              disabled={uploading}
              className="text-destructive hover:bg-destructive/10"
            >
              <X className="w-4 h-4" />
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={uploadImage}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                'Send'
              )}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          size="icon"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
        >
          <ImagePlus className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
};

export default ImageUploader;
