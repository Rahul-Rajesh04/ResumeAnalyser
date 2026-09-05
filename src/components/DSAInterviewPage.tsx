import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../contexts/AppContext';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { ArrowLeft, MessageCircle, Send, Bot, User, CheckCircle, Star, Code, Play } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import { fetchDSAQuestion, evaluateDSAAnswer, generateDSASummary } from '../ai/DSAInterviewEngine';

interface InterviewMessage {
  id: string;
  type: 'interviewer' | 'candidate';
  content: string;
  code?: string;
}

export function DSAInterviewPage() {
  const { state, navigateToPage } = useApp();
  const currentUser = state.currentUser;
  const { toast } = useToast();

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [currentCode, setCurrentCode] = useState('# Write your Python code here\n\ndef solution():\n    pass\n');
  const [interviewCompleted, setInterviewCompleted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<any | null>(null);

  const [currentQuestionData, setCurrentQuestionData] = useState<{ question: string; tip: string; topic: string } | null>(null);
  const [qaHistory, setQaHistory] = useState<any[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const loadNextQuestion = async () => {
    if (!currentUser) return;
    setIsProcessing(true);
    try {
      const data = await fetchDSAQuestion(currentUser, qaHistory.map(qa => qa.question));
      if (data.ok) {
        setCurrentQuestionData(data);
        setMessages(prev => [...prev, { id: `msg-${Date.now()}`, type: 'interviewer', content: data.question }]);
        setCurrentCode('# Write your Python code here\n\ndef solution():\n    pass\n'); // reset code editor
      }
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to fetch question.', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (messages.length === 0 && currentUser && !isProcessing) {
      setMessages([{ id: 'msg-0', type: 'interviewer', content: `Welcome to your Python DSA Technical Interview, ${currentUser.personalDetails.fullName}. Let's test your problem solving and coding skills.` }]);
      setTimeout(loadNextQuestion, 1500);
    }
  }, [currentUser]);

  const handleSubmit = async () => {
    if ((!currentAnswer.trim() && !currentCode.trim()) || !currentQuestionData) return;

    const answerMsg: InterviewMessage = {
      id: `msg-${Date.now()}`,
      type: 'candidate',
      content: currentAnswer,
      code: currentCode
    };
    setMessages(prev => [...prev, answerMsg]);
    
    const submittedAnswer = currentAnswer;
    const submittedCode = currentCode;
    const currentQ = currentQuestionData.question;
    
    setCurrentAnswer('');
    setIsProcessing(true);

    try {
      const evalData = await evaluateDSAAnswer(currentQ, submittedAnswer, submittedCode);
      const newQaItem = { question: currentQ, answer: submittedAnswer + "\n\nCode:\n" + submittedCode, score: evalData.score || 0 };
      const updatedHistory = [...qaHistory, newQaItem];
      setQaHistory(updatedHistory);

      // Add feedback message
      setMessages(prev => [...prev, { id: `msg-${Date.now()}`, type: 'interviewer', content: `Feedback: ${evalData.feedback}` }]);

      if (currentQuestionIndex < 2) { // 3 DSA questions total
        setCurrentQuestionIndex(prev => prev + 1);
        setTimeout(loadNextQuestion, 2000);
      } else {
        setInterviewCompleted(true);
        setMessages(prev => [...prev, { id: `msg-final`, type: 'interviewer', content: "Interview complete! Compiling your final technical report." }]);
        const sumData = await generateDSASummary(updatedHistory);
        if (sumData.ok) setResult(sumData);
      }
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to process answer.', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!currentUser) return null;

  if (result) {
    return (
      <div className="min-h-screen bg-background">
        <div className="border-b border-border bg-card/50 px-6 py-4 flex items-center">
           <Button variant="ghost" onClick={() => navigateToPage('dashboard')} className="btn-ghost">
             <ArrowLeft className="w-4 h-4 mr-2" /> Back
           </Button>
           <h1 className="text-2xl font-bold ml-4">DSA Interview Results</h1>
        </div>
        <div className="container mx-auto px-6 py-8 max-w-4xl">
          <Card className="card-elevated p-8 text-center mb-8">
             <CheckCircle className="w-16 h-16 text-success mx-auto mb-4" />
             <h2 className="text-3xl font-bold mb-2">Technical Assessment Complete</h2>
             <div className="text-6xl font-bold text-primary mb-2">{result.overallScore}/100</div>
             <p className="text-xl text-muted-foreground">Grade: {result.grade}</p>
          </Card>
          <Card className="card-elevated p-6 mb-8">
            <h3 className="text-xl font-bold mb-2">Overall Feedback</h3>
            <p className="text-muted-foreground">{result.overallFeedback}</p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="border-b border-border bg-card/50 px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center">
          <Button variant="ghost" onClick={() => navigateToPage('dashboard')} className="btn-ghost">
            <ArrowLeft className="w-4 h-4 mr-2" /> Exit
          </Button>
          <h1 className="text-xl font-bold ml-4">Python DSA Interview</h1>
        </div>
        <div className="font-semibold text-muted-foreground">Question {Math.min(currentQuestionIndex + 1, 3)} / 3</div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Chat */}
        <div className="w-1/2 border-r border-border flex flex-col bg-muted/10">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((message) => (
              <div key={message.id} className={`flex items-start gap-3 ${message.type === 'candidate' ? 'justify-end' : 'justify-start'}`}>
                {message.type === 'interviewer' && <div className="w-8 h-8 bg-primary/20 rounded-full flex items-center justify-center shrink-0"><Bot className="w-4 h-4 text-primary" /></div>}
                <div className={`max-w-[85%] p-4 rounded-lg ${message.type === 'candidate' ? 'bg-primary text-primary-foreground' : 'bg-card border border-border shadow-sm'}`}>
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  {message.code && (
                    <pre className="mt-2 p-2 bg-black/20 rounded text-xs font-mono overflow-x-auto">
                      {message.code}
                    </pre>
                  )}
                </div>
              </div>
            ))}
            {isProcessing && (
               <div className="flex items-center gap-2 text-muted-foreground text-sm p-4"><Bot className="w-4 h-4 animate-bounce"/> AI is thinking...</div>
            )}
            <div ref={messagesEndRef} />
          </div>
          
          <div className="p-4 border-t border-border bg-card">
            <label className="text-xs font-semibold uppercase text-muted-foreground mb-2 block">Explanation / Complexity Analysis</label>
            <Input
              value={currentAnswer}
              onChange={e => setCurrentAnswer(e.target.value)}
              placeholder="Explain your approach or time/space complexity..."
              disabled={isProcessing || interviewCompleted}
            />
          </div>
        </div>

        {/* Right Panel: Code Editor */}
        <div className="w-1/2 flex flex-col">
          <div className="p-3 border-b border-border bg-card flex justify-between items-center shrink-0">
             <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Code className="w-4 h-4"/> Python 3 Editor</div>
             {currentQuestionData && <Badge variant="outline">{currentQuestionData.topic}</Badge>}
          </div>
          <textarea 
            className="flex-1 p-4 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm resize-none focus:outline-none"
            value={currentCode}
            onChange={e => setCurrentCode(e.target.value)}
            spellCheck={false}
            disabled={isProcessing || interviewCompleted}
          />
          <div className="p-4 border-t border-border bg-card shrink-0 flex justify-end">
            <Button onClick={handleSubmit} disabled={isProcessing || interviewCompleted} className="btn-hero w-full">
              <Play className="w-4 h-4 mr-2" /> Submit Solution & Explanation
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
