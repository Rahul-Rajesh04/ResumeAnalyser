// src/components/ChatbotPage.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { ArrowLeft, Send, Bot, User, MessageCircle } from 'lucide-react';
import { sendChatMessage, ChatMessage } from '../ai/ChatEngine';

export function ChatbotPage() {
  const { state, navigateToPage } = useApp();
  const currentUser = state.currentUser;
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length === 0 && currentUser) {
      setMessages([
        { 
          role: 'mentor', 
          content: `Hi ${currentUser.personalDetails.fullName}! I'm Alex, your AI Career Mentor. I can help you tailor your resume, prep for interviews, or plan your next career move. What's on your mind today?` 
        }
      ]);
    }
  }, [currentUser, messages.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSendMessage = async () => {
    if (!currentMessage.trim() || !currentUser) return;

    const newMsg: ChatMessage = { role: 'user', content: currentMessage };
    setMessages(prev => [...prev, newMsg]);
    setCurrentMessage('');
    setIsProcessing(true);

    try {
      const { reply } = await sendChatMessage(currentMessage, messages, currentUser);
      setMessages(prev => [...prev, { role: 'mentor', content: reply }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'mentor', content: 'Oops, something went wrong on my end. Please try again.' }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!currentUser) return null;

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigateToPage('dashboard')} className="btn-ghost">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Career Mentor</h1>
              <p className="text-muted-foreground">Ask for career advice, resume tips, or interview prep.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8 max-w-4xl h-[calc(100vh-140px)] flex flex-col">
        <Card className="card-elevated flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((message, idx) => (
              <div key={idx} className={`flex items-start gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.role === 'mentor' && (
                  <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                
                <div className={`max-w-[80%] p-4 rounded-lg whitespace-pre-wrap ${
                  message.role === 'user' ? 'bg-primary text-primary-foreground ml-auto' : 'bg-muted/50 text-foreground'
                }`}>
                  {message.content}
                </div>

                {message.role === 'user' && (
                  <div className="w-8 h-8 bg-accent/20 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-accent" />
                  </div>
                )}
              </div>
            ))}
            
            {isProcessing && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 text-primary animate-pulse" />
                </div>
                <div className="bg-muted/50 p-4 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-border p-4 bg-card">
            <div className="flex gap-3">
              <Input
                type="text"
                placeholder="Ask Alex a question..."
                value={currentMessage}
                onChange={(e) => setCurrentMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                className="flex-1"
                disabled={isProcessing}
              />
              <Button onClick={handleSendMessage} disabled={!currentMessage.trim() || isProcessing} className="btn-hero">
                <Send className="w-4 h-4" />
              </Button>
            </div>
            {messages.length === 1 && (
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                <Badge variant="outline" className="cursor-pointer whitespace-nowrap hover:bg-secondary" onClick={() => setCurrentMessage("How can I improve my resume?")}>How can I improve my resume?</Badge>
                <Badge variant="outline" className="cursor-pointer whitespace-nowrap hover:bg-secondary" onClick={() => setCurrentMessage("What jobs match my skills?")}>What jobs match my skills?</Badge>
                <Badge variant="outline" className="cursor-pointer whitespace-nowrap hover:bg-secondary" onClick={() => setCurrentMessage("Give me a common interview question.")}>Give me a common interview question.</Badge>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
