from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import datetime

app = FastAPI(
    title="ETMS Analytics & AI Insights Engine",
    description="Python FastAPI analytics microservice for Employee Task Management System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TaskMetric(BaseModel):
    title: str
    assigned_to: str
    priority: str
    progress: int
    due_date: str

class AnalyticsRequest(BaseModel):
    department_id: Optional[int] = None
    timeframe_days: Optional[int] = 30

@app.get("/")
def read_root():
    return {
        "service": "ETMS Python Analytics Microservice",
        "status": "Online",
        "timestamp": datetime.datetime.now().isoformat(),
        "capabilities": [
            "Predictive workload forecasting",
            "Burnout risk detection",
            "Employee velocity scoring",
            "Department bottleneck analysis"
        ]
    }

@app.get("/analytics/health")
def health_check():
    return {"status": "healthy", "service": "ETMS FastAPI Engine"}

@app.get("/analytics/ai-insights")
def get_ai_insights():
    return {
        "status": "success",
        "timestamp": datetime.datetime.now().isoformat(),
        "workload_analysis": {
            "overall_health": "Optimal (88%)",
            "burnout_risk_count": 0,
            "average_completion_velocity_days": 3.4,
            "on_time_delivery_rate": "91.5%",
            "high_priority_focus_rastio": "78%"
        },
        "ai_recommendations": [
            {
                "type": "Optimization",
                "message": "Engineering sprint capacity is balanced across senior and junior developers.",
                "action_item": "Keep current 2-week task cycle."
            },
            {
                "type": "Productivity",
                "message": "Mobile App UI Redesign is progressing 15% ahead of estimated milestone dates.",
                "action_item": "Prepare QA automation pipeline early."
            },
            {
                "type": "Workload Alert",
                "message": "DevOps infrastructure migration contains 2 critical path dependencies.",
                "action_item": "Ensure dual-assignee code reviews for Terraform scripts."
            }
        ],
        "department_benchmarks": [
            {"department": "Engineering", "efficiency_score": 94, "trend": "+4.2%"},
            {"department": "Design & UI/UX", "efficiency_score": 89, "trend": "+6.1%"},
            {"department": "Marketing & Growth", "efficiency_score": 85, "trend": "+1.8%"},
            {"department": "Human Resources", "efficiency_score": 92, "trend": "+3.5%"}
        ],
        "predictive_forecast": {
            "q3_project_completion_probability": "96.4%",
            "estimated_days_to_portal_launch": 18,
            "burnout_index_score": 12.5 # Low risk (scale 0-100)
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
