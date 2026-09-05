// src/components/ResumeGeneratorPage.tsx
import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ArrowLeft, FileText, Printer, Copy, Brain } from 'lucide-react';
import { generateResume, GeneratedResume } from '../ai/ResumeGeneratorEngine';
import { useToast } from '../hooks/use-toast';

export function ResumeGeneratorPage() {
  const { state, navigateToPage } = useApp();
  const currentUser = state.currentUser;
  const { toast } = useToast();
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [resumeData, setResumeData] = useState<GeneratedResume | null>(null);

  const handleGenerate = async () => {
    if (!currentUser) return;
    setIsGenerating(true);
    const data = await generateResume(currentUser);
    if (data) {
      setResumeData(data);
      toast({ title: 'Success', description: 'Resume generated successfully!' });
    } else {
      toast({ title: 'Error', description: 'Failed to generate resume.', variant: 'destructive' });
    }
    setIsGenerating(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = () => {
    if (!resumeData) return;
    const { summary, skills, experience, projects, education, certifications } = resumeData.sections;
    let text = `${currentUser?.personalDetails.fullName}\n${currentUser?.personalDetails.email} | ${currentUser?.personalDetails.phone?.number}\n\n`;
    
    text += `SUMMARY\n${summary}\n\n`;
    
    text += `SKILLS\n`;
    skills.forEach(s => { text += `${s.category}: ${s.items.join(', ')}\n`; });
    text += `\n`;

    text += `EXPERIENCE\n`;
    experience.forEach(e => {
      text += `${e.position} at ${e.company} (${e.duration})\n`;
      e.bullets.forEach(b => { text += `- ${b}\n`; });
      text += `\n`;
    });

    text += `PROJECTS\n`;
    projects.forEach(p => {
      text += `${p.title} | ${p.technologies.join(', ')}\n`;
      p.bullets.forEach(b => { text += `- ${b}\n`; });
      text += `\n`;
    });

    text += `EDUCATION\n`;
    education.forEach(e => { text += `${e.degree} - ${e.institution} (${e.year})\n`; });
    text += `\n`;

    navigator.clipboard.writeText(text);
    toast({ title: 'Copied', description: 'Resume copied to clipboard.' });
  };

  if (!currentUser) return null;

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50 backdrop-blur-sm print:hidden">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={() => navigateToPage('dashboard')} className="btn-ghost">
                <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-foreground">AI Resume Generator</h1>
                <p className="text-muted-foreground">Transform your profile into a professional, ATS-friendly resume.</p>
              </div>
            </div>
            <div className="flex gap-2">
              {resumeData && (
                <>
                  <Button variant="outline" onClick={handleCopy}><Copy className="w-4 h-4 mr-2"/> Copy Text</Button>
                  <Button variant="outline" onClick={handlePrint}><Printer className="w-4 h-4 mr-2"/> Print / PDF</Button>
                </>
              )}
              <Button onClick={handleGenerate} disabled={isGenerating} className="btn-hero">
                {isGenerating ? <Brain className="w-4 h-4 mr-2 animate-pulse" /> : <FileText className="w-4 h-4 mr-2" />}
                {isGenerating ? 'Generating...' : 'Generate Resume'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        {!resumeData && !isGenerating && (
          <div className="text-center text-muted-foreground mt-20 print:hidden">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <h2 className="text-xl font-medium mb-2">Ready to create your resume?</h2>
            <p>Click Generate Resume to let AI craft your professional document based on your profile.</p>
          </div>
        )}

        {isGenerating && (
          <div className="text-center text-primary mt-20 print:hidden">
            <Brain className="w-16 h-16 mx-auto mb-4 animate-bounce" />
            <h2 className="text-xl font-medium mb-2">AI is writing your resume...</h2>
            <p className="text-muted-foreground">Applying industry best practices and ATS optimization.</p>
          </div>
        )}

        {resumeData && (
          <Card className="max-w-4xl mx-auto bg-white text-black p-10 shadow-lg print:shadow-none print:p-0 print:mx-0 print:max-w-none">
            {/* Header */}
            <div className="text-center border-b-2 border-gray-300 pb-6 mb-6">
              <h1 className="text-3xl font-bold uppercase tracking-wider mb-2">{currentUser.personalDetails.fullName}</h1>
              <div className="text-sm text-gray-600 flex justify-center gap-4 flex-wrap">
                <span>{currentUser.personalDetails.email}</span>
                {currentUser.personalDetails.phone?.number && <span>| {currentUser.personalDetails.phone.countryCode} {currentUser.personalDetails.phone.number}</span>}
                {currentUser.personalDetails.location && <span>| {currentUser.personalDetails.location}</span>}
              </div>
            </div>

            {/* Summary */}
            {resumeData.sections.summary && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Professional Summary</h2>
                <p className="text-sm leading-relaxed text-gray-700">{resumeData.sections.summary}</p>
              </div>
            )}

            {/* Skills */}
            {resumeData.sections.skills?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Skills</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                  {resumeData.sections.skills.map((s, i) => (
                    <div key={i}><span className="font-semibold">{s.category}:</span> {s.items.join(', ')}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Experience */}
            {resumeData.sections.experience?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Experience</h2>
                <div className="space-y-4">
                  {resumeData.sections.experience.map((e, i) => (
                    <div key={i}>
                      <div className="flex justify-between font-bold text-gray-800">
                        <span>{e.position} <span className="font-normal italic">at {e.company}</span></span>
                        <span className="text-sm">{e.duration}</span>
                      </div>
                      <ul className="list-disc list-outside ml-5 mt-2 space-y-1 text-sm text-gray-700">
                        {e.bullets.map((b, j) => <li key={j}>{b}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Projects */}
            {resumeData.sections.projects?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Projects</h2>
                <div className="space-y-4">
                  {resumeData.sections.projects.map((p, i) => (
                    <div key={i}>
                      <div className="font-bold text-gray-800">
                        {p.title} <span className="font-normal text-sm italic">| {p.technologies.join(', ')}</span>
                      </div>
                      <ul className="list-disc list-outside ml-5 mt-1 space-y-1 text-sm text-gray-700">
                        {p.bullets.map((b, j) => <li key={j}>{b}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {resumeData.sections.education?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Education</h2>
                <div className="space-y-2">
                  {resumeData.sections.education.map((e, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="font-bold text-gray-800">{e.degree} <span className="font-normal italic">- {e.institution}</span></span>
                      <span>{e.year}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certifications */}
            {resumeData.sections.certifications?.length > 0 && (
              <div className="mb-6">
                <h2 className="text-lg font-bold border-b border-gray-300 mb-2 uppercase text-gray-800">Certifications</h2>
                <div className="space-y-1 text-sm">
                  {resumeData.sections.certifications.map((c, i) => (
                    <div key={i}><span className="font-semibold">{c.name}</span> - {c.issuer} ({c.date})</div>
                  ))}
                </div>
              </div>
            )}

          </Card>
        )}
      </div>
    </div>
  );
}
