import { useState } from 'react';
import { Send, Phone, MessageSquare, ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import VoiceRecorder from './VoiceRecorder';
import ImageUploader from './ImageUploader';

type MessageType = 'text' | 'sms' | 'voice' | 'image';

interface LocationData {
  latitude: number;
  longitude: number;
  locationName?: string;
}

interface ChatInputProps {
  onSendMessage: (content: string, type: MessageType) => void;
  onSendVoice: (audioBlob: Blob) => void;
  onSendImage: (imageUrl: string, location?: LocationData) => void;
  disabled?: boolean;
}

const ChatInput = ({ onSendMessage, onSendVoice, onSendImage, disabled }: ChatInputProps) => {
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<MessageType>('text');

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message.trim(), messageType);
      setMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleImageUpload = (imageUrl: string, location?: LocationData) => {
    onSendImage(imageUrl, location);
  };

  return (
    <div className="border-t border-border bg-card/50 p-4 space-y-3">
      <Tabs value={messageType} onValueChange={(v) => setMessageType(v as MessageType)} className="w-full">
        <TabsList className="grid w-full grid-cols-4 bg-muted/50">
          <TabsTrigger value="text" className="flex items-center gap-2 text-xs font-sans">
            <MessageSquare className="w-3 h-3" />
            Text
          </TabsTrigger>
          <TabsTrigger value="sms" className="flex items-center gap-2 text-xs font-sans">
            <Phone className="w-3 h-3" />
            SMS
          </TabsTrigger>
          <TabsTrigger value="voice" className="flex items-center gap-2 text-xs font-sans">
            Voice
          </TabsTrigger>
          <TabsTrigger value="image" className="flex items-center gap-2 text-xs font-sans">
            <ImagePlus className="w-3 h-3" />
            Photo
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex items-center gap-2">
        {messageType === 'voice' ? (
          <div className="flex-1 flex items-center justify-center py-2 px-4 bg-muted/30 rounded-lg">
            <VoiceRecorder onRecordingComplete={onSendVoice} disabled={disabled} />
          </div>
        ) : messageType === 'image' ? (
          <div className="flex-1 flex items-center justify-center py-2 px-4 bg-muted/30 rounded-lg">
            <ImageUploader onUploadComplete={handleImageUpload} disabled={disabled} />
          </div>
        ) : (
          <>
            <Input
              placeholder={messageType === 'sms' ? 'Type SMS note...' : 'Type field message...'}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={disabled}
              className="flex-1 bg-background/50 font-sans"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || disabled}
              size="icon"
            >
              <Send className="w-4 h-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default ChatInput;
