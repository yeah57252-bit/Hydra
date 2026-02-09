import { useState, useRef } from 'react';
import { Mic, Square, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface VoiceRecorderProps {
  onRecordingComplete: (audioBlob: Blob) => void;
  disabled?: boolean;
}

const VoiceRecorder = ({ onRecordingComplete, disabled }: VoiceRecorderProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // CRITICAL: getUserMedia must be called directly in click handler
  const startRecording = async () => {
    try {
      // Request microphone access directly in click handler
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
        }
      });
      
      streamRef.current = stream;
      chunksRef.current = [];

      // Determine best supported mime type
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') 
        ? 'audio/webm' 
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : 'audio/wav';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        chunksRef.current = [];
        // Stop all tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
    } catch (error: any) {
      console.error('Error accessing microphone:', error);
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        toast.error('Microphone access denied. Please allow microphone access in your browser settings.');
      } else if (error.name === 'NotFoundError') {
        toast.error('No microphone found. Please connect a microphone.');
      } else {
        toast.error('Could not access microphone. Please check your permissions.');
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendRecording = () => {
    if (audioBlob) {
      onRecordingComplete(audioBlob);
      setAudioBlob(null);
    }
  };

  const cancelRecording = () => {
    setAudioBlob(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  return (
    <div className="flex items-center gap-2">
      {audioBlob ? (
        <>
          <audio controls className="h-10 max-w-[150px]">
            <source src={URL.createObjectURL(audioBlob)} type="audio/webm" />
          </audio>
          <Button
            variant="ghost"
            size="icon"
            onClick={cancelRecording}
            className="text-destructive hover:bg-destructive/10"
          >
            <Square className="w-4 h-4" />
          </Button>
          <Button
            variant="default"
            size="icon"
            onClick={sendRecording}
            disabled={disabled}
          >
            <Send className="w-4 h-4" />
          </Button>
        </>
      ) : (
        <Button
          variant={isRecording ? 'destructive' : 'outline'}
          size="icon"
          onClick={isRecording ? stopRecording : startRecording}
          disabled={disabled}
          className={cn(
            'relative',
            isRecording && 'animate-pulse'
          )}
        >
          {isRecording ? (
            <Square className="w-4 h-4" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
          {isRecording && (
            <span className="absolute inset-0 rounded-md bg-destructive/50 animate-pulse-ring" />
          )}
        </Button>
      )}
    </div>
  );
};

export default VoiceRecorder;
