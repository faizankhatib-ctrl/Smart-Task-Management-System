import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  Lightbulb,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Card, Spinner } from '../components/common';
import { useToast } from '../context/ToastContext';
import {
  analyzeWorkspaceAI,
  fetchAIStatus,
  generateAIProjectPlan,
  generateTaskFromNL,
} from '../services/aiService';
import { createTask } from '../services/taskService';
import {
  addProjectMilestone,
  createProject,
  fetchProjects,
} from '../services/projectService';

const AI_TABS = [
  { id: 'nl-task', label: 'Natural Language → Task', icon: Wand2 },
  { id: 'project-plan', label: 'AI Project Planner', icon: FolderKanban },
  { id: 'insights', label: 'Insights & Risk Detector', icon: ShieldAlert },
];

function AIAssistantPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('nl-task');
  const [aiStatus, setAiStatus] = useState({
    configured: false,
    provider: null,
    model: null,
  });
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [projects, setProjects] = useState([]);

  // Tab 1: NL -> Task
  const [nlPrompt, setNlPrompt] = useState('');
  const [generatingTask, setGeneratingTask] = useState(false);
  const [taskPreview, setTaskPreview] = useState(null);
  const [savingTask, setSavingTask] = useState(false);

  // Tab 2: Project Planner
  const [planGoal, setPlanGoal] = useState('');
  const [timeframeWeeks, setTimeframeWeeks] = useState(4);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planPreview, setPlanPreview] = useState(null);
  const [savingPlan, setSavingPlan] = useState(false);

  // Tab 3: Workspace Analysis
  const [analysisProjectId, setAnalysisProjectId] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);

  const checkStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const [statusRes, projRes] = await Promise.all([
        fetchAIStatus(),
        fetchProjects().catch(() => ({ projects: [] })),
      ]);
      setAiStatus({
        configured: Boolean(statusRes.configured),
        provider: statusRes.provider || null,
        model: statusRes.model || null,
      });
      setProjects(projRes.projects || []);
    } catch {
      setAiStatus({ configured: false, provider: null, model: null });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleGenerateTask = async (e) => {
    e.preventDefault();
    if (!nlPrompt.trim()) return;
    setGeneratingTask(true);
    setTaskPreview(null);
    try {
      const res = await generateTaskFromNL(nlPrompt.trim());
      setTaskPreview(res.suggestion);
      toast.success('AI generated structured task preview');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to generate task from prompt'
      );
    } finally {
      setGeneratingTask(false);
    }
  };

  const handleCreateSuggestedTask = async () => {
    if (!taskPreview) return;
    setSavingTask(true);
    try {
      await createTask({
        title: taskPreview.title,
        description: taskPreview.description,
        priority: taskPreview.priority,
        status: 'Pending',
        dueDate: taskPreview.dueDate || null,
        category: taskPreview.category || 'General',
        tags: taskPreview.tags || [],
        estimatedHours: taskPreview.estimatedHours || 0,
        subtasks: taskPreview.subtasks || [],
      });
      toast.success(`Created task "${taskPreview.title}"`);
      setTaskPreview(null);
      setNlPrompt('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save generated task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    if (!planGoal.trim()) return;
    setGeneratingPlan(true);
    setPlanPreview(null);
    try {
      const res = await generateAIProjectPlan({
        goal: planGoal.trim(),
        timeframeWeeks: Number(timeframeWeeks) || 4,
      });
      setPlanPreview(res.plan);
      toast.success('AI generated project plan');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to generate project plan'
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleCreatePlannedProject = async () => {
    if (!planPreview?.project) return;
    setSavingPlan(true);
    try {
      const createdProj = await createProject({
        name: planPreview.project.name,
        description: planPreview.project.description,
        status: planPreview.project.status || 'Planning',
        priority: planPreview.project.priority || 'Medium',
        startDate: planPreview.project.startDate || null,
        endDate: planPreview.project.endDate || null,
      });
      const projId = createdProj.project._id;

      for (const m of planPreview.milestones || []) {
        await addProjectMilestone(projId, {
          title: m.title,
          dueDate: m.dueDate || null,
        });
      }

      for (const t of planPreview.tasks || []) {
        await createTask({
          title: t.title,
          description: t.description || '',
          priority: t.priority || 'Medium',
          status: 'Pending',
          dueDate: t.dueDate || null,
          category: t.category || 'General',
          estimatedHours: t.estimatedHours || 0,
          subtasks: t.subtasks || [],
          project: projId,
          columnId: 'Pending',
        });
      }

      toast.success(
        `Created project "${createdProj.project.name}" with ${
          (planPreview.milestones || []).length
        } milestones and ${(planPreview.tasks || []).length} tasks`
      );
      navigate(`/projects/${projId}`);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to save generated project'
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleAnalyzeWorkspace = async () => {
    setAnalyzing(true);
    setAnalysisResult(null);
    try {
      const res = await analyzeWorkspaceAI(analysisProjectId);
      setAnalysisResult(res);
      toast.success('AI analysis complete');
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to analyze workspace'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  if (loadingStatus) {
    return <Spinner label="Checking server AI integration status..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="tasks-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h2 className="tasks-heading" style={{ marginBottom: 0 }}>
              AI Productivity Assistant
            </h2>
            {aiStatus.configured ? (
              <span className="kbd-badge" style={{ color: 'var(--accent-mint)', borderColor: 'var(--border-mint-glow)' }}>
                <CheckCircle2 size={11} /> {aiStatus.provider} &bull;{' '}
                {aiStatus.model}
              </span>
            ) : (
              <span className="kbd-badge" style={{ color: 'var(--accent-amber-text)' }}>
                Integration-Ready (No Key Set)
              </span>
            )}
          </div>
          <p className="tasks-subheading">
            Server-side LLM workflows for natural-language task parsing, project planning, and risk analysis.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={checkStatus}>
          <RefreshCw size={14} />
          <span>Re-check Status</span>
        </Button>
      </div>

      {/* Honest Integration-Ready Setup Banner */}
      {!aiStatus.configured && (
        <Card
          style={{
            borderColor: 'rgba(245, 158, 11, 0.35)',
            background: 'var(--bg-card)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem' }}>
            <span
              className="kpi-icon"
              style={{
                background: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
                flexShrink: 0,
              }}
            >
              <AlertCircle size={18} />
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.98rem', marginBottom: '0.25rem' }}>
                AI Provider Not Configured — Integration-Ready Interface Active
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                No server-side AI API key was detected. TaskFlow never fabricates fake AI output. To activate live Gemini or OpenAI responses, set one of these environment variables in{' '}
                <code className="kbd-badge">server/.env</code> or Render Environment Settings and restart the backend:
              </p>
              <div className="tag-list font-mono" style={{ fontSize: '0.78rem' }}>
                <span className="kbd-badge">GEMINI_API_KEY=your_gemini_key</span>
                <span className="kbd-badge">OPENAI_API_KEY=your_openai_key</span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Workflow Tabs */}
      <div className="project-tabs" role="tablist" aria-label="AI Assistant workflows">
        {AI_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`project-tab-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Natural Language -> Task */}
      {activeTab === 'nl-task' && (
        <Card
          title="Natural Language to Structured Task"
          subtitle="Describe a deliverable naturally to extract title, priority, due date, category, hours, and subtasks"
          action={<Bot size={18} color="var(--accent-mint)" />}
        >
          <form onSubmit={handleGenerateTask} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <textarea
              className="form-control"
              rows={3}
              placeholder='e.g., "Prepare Q3 API security audit and Postman regression suite by next Friday, high priority, 4 hours"'
              value={nlPrompt}
              onChange={(e) => setNlPrompt(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="submit"
                variant="primary"
                loading={generatingTask}
                disabled={!aiStatus.configured || !nlPrompt.trim()}
              >
                <Sparkles size={15} />
                <span>
                  {generatingTask ? 'Parsing with AI...' : 'Generate Task Preview'}
                </span>
              </Button>
            </div>
          </form>

          {taskPreview && (
            <div className="ai-preview-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                  {taskPreview.title}
                </h3>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span className="category-chip">{taskPreview.category}</span>
                  <Badge label={taskPreview.priority} />
                </div>
              </div>

              {taskPreview.description && (
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  {taskPreview.description}
                </p>
              )}

              <div className="font-mono" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                <span>
                  <Calendar size={12} /> Due: {taskPreview.dueDate || 'Flexible'}
                </span>
                <span>
                  <Clock size={12} /> Est: {taskPreview.estimatedHours}h
                </span>
              </div>

              {(taskPreview.priorityReasoning || taskPreview.deadlineReasoning) && (
                <div className="ai-reasoning-box">
                  {taskPreview.priorityReasoning && (
                    <div>
                      <strong>Priority rationale:</strong> {taskPreview.priorityReasoning}
                    </div>
                  )}
                  {taskPreview.deadlineReasoning && (
                    <div>
                      <strong>Deadline rationale:</strong> {taskPreview.deadlineReasoning}
                    </div>
                  )}
                </div>
              )}

              {Array.isArray(taskPreview.subtasks) && taskPreview.subtasks.length > 0 && (
                <div>
                  <div className="drawer-section-label" style={{ marginBottom: '0.35rem' }}>
                    Suggested Checklist ({taskPreview.subtasks.length})
                  </div>
                  <div className="subtask-form-list">
                    {taskPreview.subtasks.map((s, idx) => (
                      <div key={idx} className="subtask-form-item">
                        <span className="subtask-form-text">{s.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <Button
                  variant="primary"
                  loading={savingTask}
                  onClick={handleCreateSuggestedTask}
                >
                  <Plus size={15} />
                  <span>{savingTask ? 'Saving...' : '1-Click Create Task'}</span>
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: AI Project Planner */}
      {activeTab === 'project-plan' && (
        <Card
          title="AI Project Planner"
          subtitle="Turn a project goal and timeline into milestones and actionable Kanban tasks"
          action={<FolderKanban size={18} color="var(--accent-mint)" />}
        >
          <form onSubmit={handleGeneratePlan} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <textarea
              className="form-control"
              rows={3}
              placeholder='e.g., "Launch SaaS customer onboarding portal with email verification, analytics dashboard, and mobile polish"'
              value={planGoal}
              onChange={(e) => setPlanGoal(e.target.value)}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <label className="form-label" htmlFor="ai-weeks" style={{ marginBottom: 0 }}>
                  Target Weeks:
                </label>
                <input
                  id="ai-weeks"
                  type="number"
                  min="1"
                  max="52"
                  className="form-control"
                  style={{ width: '90px' }}
                  value={timeframeWeeks}
                  onChange={(e) => setTimeframeWeeks(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={generatingPlan}
                disabled={!aiStatus.configured || !planGoal.trim()}
              >
                <Sparkles size={15} />
                <span>
                  {generatingPlan ? 'Drafting Plan...' : 'Generate Project Plan'}
                </span>
              </Button>
            </div>
          </form>

          {planPreview && (
            <div className="ai-preview-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                    {planPreview.project?.name}
                  </h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    {planPreview.project?.description}
                  </p>
                </div>
                <Badge label={planPreview.project?.priority || 'Medium'} />
              </div>

              {planPreview.planningNotes && (
                <div className="ai-reasoning-box">{planPreview.planningNotes}</div>
              )}

              <div>
                <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
                  Milestones ({(planPreview.milestones || []).length})
                </div>
                <div className="task-mini-list">
                  {(planPreview.milestones || []).map((m, i) => (
                    <div key={i} className="task-mini-row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, fontSize: '0.88rem' }}>
                        <Flag size={13} color="var(--accent-cyan)" />
                        {m.title}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {m.dueDate || 'TBD'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
                  Generated Tasks ({(planPreview.tasks || []).length})
                </div>
                <div className="task-mini-list">
                  {(planPreview.tasks || []).map((t, i) => (
                    <div key={i} className="task-mini-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.title}</div>
                        <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {t.category} &bull; {t.estimatedHours}h &bull; Due {t.dueDate || 'TBD'}
                        </div>
                      </div>
                      <Badge label={t.priority} />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="primary"
                  loading={savingPlan}
                  onClick={handleCreatePlannedProject}
                >
                  <Plus size={15} />
                  <span>
                    {savingPlan
                      ? 'Creating Workspace...'
                      : '1-Click Create Project & Tasks'}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: Workspace Insights & Risk Detector */}
      {activeTab === 'insights' && (
        <Card
          title="Workspace Insights & Risk Detector"
          subtitle="Analyze real MongoDB tasks and projects for bottlenecks, overdue risk, and recommendations"
          action={<ShieldAlert size={18} color="var(--accent-mint)" />}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <select
              className="form-control"
              style={{ maxWidth: '320px' }}
              value={analysisProjectId}
              onChange={(e) => setAnalysisProjectId(e.target.value)}
              aria-label="Analysis scope"
            >
              <option value="">Full Workspace</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  Project: {p.name}
                </option>
              ))}
            </select>

            <Button
              variant="primary"
              loading={analyzing}
              disabled={!aiStatus.configured}
              onClick={handleAnalyzeWorkspace}
            >
              <Sparkles size={15} />
              <span>
                {analyzing ? 'Analyzing Workspace...' : 'Run AI Risk & Progress Analysis'}
              </span>
            </Button>
          </div>

          {analysisResult?.analysis && (
            <div className="ai-preview-box">
              <div>
                <div className="drawer-section-label" style={{ marginBottom: '0.35rem' }}>
                  Executive Summary
                </div>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                  {analysisResult.analysis.summary}
                </p>
              </div>

              <div>
                <div className="drawer-section-label" style={{ marginBottom: '0.35rem' }}>
                  Progress Analysis
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  {analysisResult.analysis.progressAnalysis}
                </p>
              </div>

              <div>
                <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
                  Detected Risks ({(analysisResult.analysis.risks || []).length})
                </div>
                {(analysisResult.analysis.risks || []).length === 0 ? (
                  <p className="form-helper-text">No major schedule risks flagged.</p>
                ) : (
                  <div className="task-mini-list">
                    {analysisResult.analysis.risks.map((risk, i) => (
                      <div key={i} className="task-mini-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                            <AlertTriangle size={14} color="var(--accent-coral)" />
                            {risk.title}
                          </span>
                          <Badge label={risk.severity} />
                        </div>
                        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          {risk.reason}
                        </p>
                        {risk.recommendation && (
                          <p style={{ fontSize: '0.82rem', color: 'var(--accent-mint)' }}>
                            Action: {risk.recommendation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(analysisResult.analysis.recommendations || []).length > 0 && (
                <div>
                  <div className="drawer-section-label" style={{ marginBottom: '0.45rem' }}>
                    Productivity Recommendations
                  </div>
                  <div className="task-mini-list">
                    {analysisResult.analysis.recommendations.map((rec, i) => (
                      <div key={i} className="task-mini-row" style={{ justifyContent: 'flex-start' }}>
                        <Lightbulb size={15} color="var(--accent-amber)" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: '0.88rem' }}>{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default AIAssistantPage;
