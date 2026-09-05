import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { ArrowLeft, MessageCircle, Send, Bot, User, CheckCircle, Star, TrendingUp, Brain, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { useToast } from '../hooks/use-toast';

interface InterviewMessage {
  id: string;
  type: 'interviewer' | 'candidate';
  content: string;
  timestamp: Date;
}

interface InterviewResult {
  overallScore: number;
  grade: string;
  categoryScores: {
    category: string;
    score: number;
    comment: string;
  }[];
  overallFeedback: string;
  topStrengths: string[];
  areasToImprove: string[];
}

// Globals for Web Speech API
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
const synth = window.speechSynthesis;

export function InterviewPage() {
  const { state, navigateToPage } = useApp();
  const currentUser = state.currentUser;
  const { toast } = useToast();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<InterviewResult | null>(null);

  const [currentQuestionData, setCurrentQuestionData] = useState<{ question: string; tip: string; topic: string } | null>(null);
  const [qaHistory, setQaHistory] = useState<{ question: string; answer: string; score?: number }[]>([]);

  // Speech states
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(true); // TTS enabled by default
  const recognitionRef = useRef<any>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  useEffect(() => {
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setCurrentAnswer(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };
      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      synth.cancel();
    };
  }, []);

  const speak = (text: string) => {
    if (!isSpeaking) return;
    synth.cancel(); // Stop current speaking
    const utterance = new SpeechSynthesisUtterance(text);
    // Optional: pick a specific voice if desired
    synth.speak(utterance);
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      if (!recognitionRef.current) {
        toast({ title: 'Not supported', description: 'Speech recognition is not supported in this browser.', variant: 'destructive' });
        return;
      }
      setCurrentAnswer('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const fetchNextQuestion = async () => {
    if (!currentUser) return;
    setIsProcessing(true);
    try {
      const res = await fetch('http://localhost:3001/api/interview/question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userProfile: currentUser,
          mode: 'general',
          previousTopics: qaHistory.map(qa => qa.question) // Hack: using past questions to avoid repetition
        })
      });
      const data = await res.json();
      if (data.ok) {
        setCurrentQuestionData(data);
        const msg: InterviewMessage = {
          id: `msg-${Date.now()}`,
          type: 'interviewer',
          content: data.question,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, msg]);
        speak(data.question);
      } else {
        throw new Error("Failed to fetch question");
      }
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to load question from AI.', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  // Start interview on mount
  useEffect(() => {
    if (messages.length === 0 && currentUser && !isProcessing) {
      const greeting = `Hello ${currentUser.personalDetails.fullName}! I'm your AI interviewer. Let's begin our session.`;
      setMessages([{
        id: 'msg-0',
        type: 'interviewer',
        content: greeting,
        timestamp: new Date()
      }]);
      speak(greeting);
      setTimeout(fetchNextQuestion, 2000);
    }
  }, [currentUser]);

  const handleSendAnswer = async () => {
    if (!currentAnswer.trim() || !currentQuestionData) return;
    
    // Stop recording if active
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const answerMsg: InterviewMessage = {
      id: `msg-${Date.now()}`,
      type: 'candidate',
      content: currentAnswer,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, answerMsg]);
    
    const submittedAnswer = currentAnswer;
    const currentQ = currentQuestionData.question;
    setCurrentAnswer('');
    setIsProcessing(true);

    try {
      // Evaluate Answer
      const evalRes = await fetch('http://localhost:3001/api/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: currentQ, answer: submittedAnswer, mode: 'general' })
      });
      const evalData = await evalRes.json();
      
      const newQaItem = { question: currentQ, answer: submittedAnswer, score: evalData.score || 0 };
      const updatedHistory = [...qaHistory, newQaItem];
      setQaHistory(updatedHistory);

      // Check if we continue or finish
      if (currentQuestionIndex < 3) { // 4 questions total
        setCurrentQuestionIndex(prev => prev + 1);
        await fetchNextQuestion();
      } else {
        setInterviewCompleted(true);
        const finishMsg = "Thank you for completing the interview! I'm now compiling your final performance report.";
        setMessages(prev => [...prev, {
          id: `msg-final`,
          type: 'interviewer',
          content: finishMsg,
          timestamp: new Date()
        }]);
        speak(finishMsg);

        // Generate Summary
        const sumRes = await fetch('http://localhost:3001/api/interview/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qaHistory: updatedHistory, mode: 'general' })
        });
        const sumData = await sumRes.json();
        if (sumData.ok) setResult(sumData);
      }
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to process answer.', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-success";
    if (score >= 60) return "text-warning";
    return "text-destructive";
  };

  if (!currentUser) return null;

  if (result) {
    return (
      <div className="min-h-screen bg-background">
        <div className="border-b border-border bg-card/50 backdrop-blur-sm">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={() => navigateToPage('dashboard')} className="btn-ghost">
                <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Interview Results</h1>
                <p className="text-muted-foreground">Your performance analysis and improvement suggestions</p>
              </div>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-6 py-8 max-w-4xl">
          <Card className="card-elevated p-8 text-center mb-8">
            <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-primary-foreground" />
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-2">Interview Complete!</h2>
            <div className={`text-6xl font-bold mb-4 ${getScoreColor(result.overallScore)}`}>
              {result.overallScore}/100
            </div>
            <div className="flex items-center justify-center gap-2 mb-4">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className={`w-6 h-6 ${i < Math.floor(result.overallScore / 20) ? 'text-warning fill-warning' : 'text-muted-foreground'}`} />
              ))}
            </div>
            <p className="text-lg font-semibold text-muted-foreground">Grade: {result.grade}</p>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {result.categoryScores?.map((feedback, index) => (
              <Card key={index} className="card-elevated p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-foreground">{feedback.category}</h3>
                  <Badge variant="secondary" className={getScoreColor(feedback.score)}>{feedback.score}/100</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{feedback.comment}</p>
              </Card>
            ))}
          </div>

          <Card className="card-elevated p-6 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Brain className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold text-foreground">Overall Feedback</h3>
            </div>
            <p className="text-muted-foreground leading-relaxed">{result.overallFeedback}</p>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <Card className="card-elevated p-6">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUp className="w-5 h-5 text-success" />
                <h3 className="text-lg font-semibold text-foreground">Top Strengths</h3>
              </div>
              <ul className="space-y-2">
                {result.topStrengths?.map((s, i) => <li key={i} className="text-sm text-muted-foreground">• {s}</li>)}
              </ul>
            </Card>
            <Card className="card-elevated p-6">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUp className="w-5 h-5 text-destructive" />
                <h3 className="text-lg font-semibold text-foreground">Areas to Improve</h3>
              </div>
              <ul className="space-y-2">
                {result.areasToImprove?.map((s, i) => <li key={i} className="text-sm text-muted-foreground">• {s}</li>)}
              </ul>
            </Card>
          </div>

          <div className="flex justify-center gap-4">
            <Button
              onClick={() => {
                setMessages([]); setCurrentQuestionIndex(0); setInterviewCompleted(false); setResult(null); setQaHistory([]); setCurrentQuestionData(null);
              }}
              variant="outline" className="btn-ghost"
            >
              Practice Again
            </Button>
            <Button onClick={() => navigateToPage('dashboard')} className="btn-accent">Finish</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={() => { synth.cancel(); navigateToPage('dashboard'); }} className="btn-ghost">
                <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">AI Voice Interview</h1>
                <p className="text-muted-foreground">Practice speaking naturally with AI</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="outline" size="sm" onClick={() => { synth.cancel(); setIsSpeaking(!isSpeaking); }}>
                {isSpeaking ? <Volume2 className="w-4 h-4 mr-2"/> : <VolumeX className="w-4 h-4 mr-2 text-muted-foreground"/>}
                {isSpeaking ? 'Voice On' : 'Voice Off'}
              </Button>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Progress</div>
                <div className="font-semibold">{Math.min(currentQuestionIndex + 1, 4)} / 4</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3">
            <Card className="card-elevated h-[60vh] flex flex-col">
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {messages.map((message) => (
                  <div key={message.id} className={`flex items-start gap-3 ${message.type === 'candidate' ? 'justify-end' : 'justify-start'}`}>
                    {message.type === 'interviewer' && (
                      <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                        <Bot className="w-4 h-4 text-primary" />
                      </div>
                    )}
                    <div className={`max-w-[80%] p-4 rounded-lg ${message.type === 'candidate' ? 'bg-primary text-primary-foreground ml-auto' : 'bg-muted/50 text-foreground'}`}>
                      <p className="text-sm leading-relaxed">{message.content}</p>
                    </div>
                    {message.type === 'candidate' && (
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
                    <div className="bg-muted/50 p-4 rounded-lg flex items-center gap-2">
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {!interviewCompleted && (
                <div className="border-t border-border p-4 bg-card">
                  <div className="flex gap-3 relative">
                    <Button 
                      variant={isListening ? "destructive" : "secondary"}
                      onClick={toggleListening}
                      disabled={isProcessing}
                      className="absolute left-1 top-1 h-8 w-8 p-0 z-10"
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </Button>
                    <Input
                      type="text"
                      placeholder={isListening ? "Listening..." : "Type your answer or click mic to speak..."}
                      value={currentAnswer}
                      onChange={(e) => setCurrentAnswer(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSendAnswer()}
                      className={`flex-1 pl-12 bg-muted/30 ${isListening ? 'ring-2 ring-destructive' : ''}`}
                      disabled={isProcessing}
                    />
                    <Button onClick={handleSendAnswer} disabled={!currentAnswer.trim() || isProcessing} className="btn-hero">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-1">
            <Card className="card-elevated p-6 sticky top-6">
              <div className="flex items-center gap-3 mb-4">
                <MessageCircle className="w-5 h-5 text-primary" />
                <h3 className="font-semibold text-foreground">Interview Tips</h3>
              </div>
              {currentQuestionData && (
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-xs text-muted-foreground uppercase tracking-wider mb-1">Topic</h4>
                    <Badge variant="outline">{currentQuestionData.topic}</Badge>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-2 text-foreground">Current Tip:</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed bg-muted/50 p-3 rounded-lg border border-border">
                      💡 {currentQuestionData.tip}
                    </p>
                  </div>
                </div>
              )}
              <div className="mt-6 pt-4 border-t border-border">
                <h4 className="font-medium text-sm mb-3 text-foreground">Voice Controls</h4>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <p>• Click the Mic icon to speak your answer instead of typing.</p>
                  <p>• Ensure your browser has microphone permissions.</p>
                  <p>• Turn off "Voice" above to mute the interviewer.</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}