import datetime
import json
import os
import pandas as pd
import plotly.express as px

# Runs the original ChatGPT o1 Plotly Gantt interface.
# Reads live data via SIRtracker's existing read-only gateways when authenticated
# (without overwriting token.json), and falls back to representative study events
# if offline or unauthenticated.


def load_events_and_efficiency():
    try:
        from sirtracker.auth import load_credentials
        from sirtracker.config import SettingsStore
        from sirtracker.domain import build_dashboard
        from sirtracker.gateways import (
            GoogleCalendarGateway,
            GoogleSheetsGateway,
        )

        settings = SettingsStore().load()
        creds = load_credentials()
        if creds and creds.valid:
            cal_gw = GoogleCalendarGateway(creds)
            sheets_gw = GoogleSheetsGateway(creds)
            cal_events = cal_gw.list_events(
                settings.calendarId,
                datetime.date.fromisoformat(settings.startDate),
            )
            eff_records = sheets_gw.read_learning_efficiency(
                settings.learningEfficiencySheetId
            )
            prio_records = sheets_gw.read_prioritizer(settings.prioritizerSheetId)
            dash = build_dashboard(
                cal_events,
                eff_records,
                prio_records,
                settings,
                today=datetime.date(2026, 4, 29),
            )
            rows = []
            for task in dash.gantt.tasks:
                for evt in task.events:
                    rows.append(
                        {
                            "Subject": evt.subject,
                            "TopicName": evt.topic,
                            "Date": datetime.date.fromisoformat(evt.date),
                            "Status": evt.status,
                            "Efficiency": evt.learningEfficiency,
                            "ColorId": evt.colorId,
                        }
                    )
            if rows:
                print(f"Loaded {len(rows)} real events via SIRtracker gateways.")
                return rows
    except Exception as exc:
        print(f"Using sample study data (live fetch skipped: {exc})")

    # Fallback representative study sessions matching the real Jan-Apr 2026 timeframe
    sample = [
        ("AI", "Search Algorithms", "2026-01-26", "Studied", 38, "11"),
        ("AI", "Search Algorithms", "2026-02-09", "Studied", 56, "5"),
        ("AI", "Search Algorithms", "2026-02-13", "Studied", 78, "10"),
        ("AI", "Search Algorithms", "2026-03-11", "Studied", 88, "10"),
        ("AI", "Search Algorithms", "2026-04-28", "Future", None, "6"),
        ("AI", "Adversarial Search", "2026-02-10", "Studied", 62, "5"),
        ("AI", "Adversarial Search", "2026-02-22", "Studied", 74, "10"),
        ("AI", "Adversarial Search", "2026-03-11", "Studied", 85, "10"),
        ("AI", "Naive Bayes", "2026-02-23", "Studied", 42, "11"),
        ("AI", "Naive Bayes", "2026-02-25", "Studied", 68, "5"),
        ("AI", "Naive Bayes", "2026-03-13", "Studied", 81, "10"),
        ("AI", "Optimization", "2026-04-10", "Studied", 32, "11"),
        ("AI", "Optimization", "2026-04-20", "Studied", 54, "5"),
        ("AI", "Optimization", "2026-04-27", "Future", None, "6"),
        ("CAD", "Introduction", "2026-01-29", "Studied", 48, "5"),
        ("CAD", "Introduction", "2026-02-05", "Studied", 65, "5"),
        ("CAD", "Introduction", "2026-02-26", "Studied", 82, "10"),
        ("CAD", "Introduction", "2026-03-07", "Studied", 90, "10"),
        ("CAD", "Instructions", "2026-02-02", "Studied", 40, "11"),
        ("CAD", "Instructions", "2026-02-07", "Studied", 55, "5"),
        ("CAD", "Instructions", "2026-02-16", "Studied", 72, "10"),
        ("CAD", "Instructions", "2026-02-21", "Studied", 79, "10"),
        ("CAD", "Instructions", "2026-03-03", "Studied", 86, "10"),
        ("CAD", "Instructions", "2026-04-06", "Studied", 92, "10"),
        ("CAD", "Pipelines", "2026-03-24", "Studied", 46, "11"),
        ("CAD", "Pipelines", "2026-04-03", "Studied", 64, "5"),
        ("CAD", "Pipelines", "2026-04-29", "Future", None, "6"),
        ("CAD", "Memory", "2026-04-08", "Studied", 58, "5"),
        ("CAD", "Memory", "2026-04-12", "Studied", 76, "10"),
        ("SP", "Agile", "2026-01-26", "Studied", 35, "11"),
        ("SP", "Agile", "2026-02-04", "Studied", 52, "5"),
        ("SP", "Agile", "2026-02-13", "Studied", 75, "10"),
        ("SP", "Requirements", "2026-02-07", "Studied", 44, "11"),
        ("SP", "Requirements", "2026-02-12", "Studied", 60, "5"),
        ("SP", "Requirements", "2026-02-17", "Studied", 77, "10"),
        ("SP", "Project Planning", "2026-02-12", "Studied", 50, "5"),
        ("SP", "Project Planning", "2026-02-16", "Studied", 70, "10"),
        ("SP", "DevOps", "2026-02-20", "Studied", 28, "11"),
    ]
    return [
        {
            "Subject": s,
            "TopicName": t,
            "Date": datetime.date.fromisoformat(d),
            "Status": st,
            "Efficiency": eff,
            "ColorId": cid,
        }
        for s, t, d, st, eff, cid in sample
    ]


def main():
    raw_events = load_events_and_efficiency()

    # Exact original ChatGPT o1 grouping & date filter logic
    start_date_filter = datetime.date(2026, 1, 12)
    today = datetime.date(2026, 4, 29)

    topic_data = {}
    for evt in raw_events:
        start_date = evt["Date"]
        if start_date < start_date_filter:
            continue
        key = f"{evt['Subject']} {evt['TopicName']}"
        if key not in topic_data:
            topic_data[key] = {
                "Subject": evt["Subject"],
                "Topic Name": evt["TopicName"],
                "Status": evt["Status"],
                "Events": [],
                "Days Since Last Studied": None,
            }
        topic_data[key]["Events"].append(
            {
                "Start": start_date,
                "Status": evt["Status"],
                "Subject": evt["Subject"],
                "Topic Name": evt["TopicName"],
                "Color ID": evt["ColorId"],
                "Efficiency": evt["Efficiency"],
            }
        )

    for topic, data in topic_data.items():
        events = sorted(data["Events"], key=lambda x: x["Start"])
        data["Events"] = events
        studied_events = [
            e for e in events if e["Status"] == "Studied" and e["Start"] <= today
        ]
        if studied_events:
            data["Days Since Last Studied"] = (today - studied_events[-1]["Start"]).days
        else:
            data["Days Since Last Studied"] = None

    gantt_data = []
    for topic, data in topic_data.items():
        events = data["Events"]
        subject = data["Subject"]
        topic_name = data["Topic Name"]
        days_since = data["Days Since Last Studied"]
        task_label = f"{topic} [{days_since} days]" if days_since is not None else f"{topic} [N/A]"

        for i, event in enumerate(events):
            start_date = event["Start"]
            status = event["Status"]
            eff = event["Efficiency"]
            eff_display = f"{int(round(eff))}%" if eff is not None else "N/A"
            interval = None if i == 0 else (start_date - events[i - 1]["Start"]).days
            finish_date = start_date + datetime.timedelta(days=1)

            gantt_data.append(
                {
                    "Subject": subject,
                    "Topic": topic,
                    "Task": task_label,
                    "Start": datetime.datetime.combine(start_date, datetime.time.min),
                    "Finish": datetime.datetime.combine(finish_date, datetime.time.min),
                    "Resource": status,
                    "Learning Efficiency": eff,
                    "Learning Efficiency Display": eff_display,
                    "Days Since Last Event": interval,
                    "Text": f"{eff_display}<br>{interval}",
                    "HoverText": (
                        f"Subject: {subject}<br>"
                        f"Topic: {topic_name}<br>"
                        f"Date: {start_date.strftime('%A, %b %d')}<br>"
                        f"<b>Learning Efficiency:</b> {eff_display}<br>"
                        f"<b>Interval:</b> {interval}"
                    ),
                    "Color ID": event["Color ID"],
                }
            )

    def get_color(efficiency, status):
        if status == "Future":
            return "#E67C73"  # Flamingo
        if efficiency is None or pd.isna(efficiency):
            return "#616161"  # Graphite
        colors = {
            0: (213, 0, 0),      # Tomato
            50: (246, 191, 38),  # Banana
            100: (11, 128, 67),  # Basil
        }
        if efficiency <= 50:
            ratio = efficiency / 50
            start_color, end_color = colors[0], colors[50]
        else:
            ratio = (efficiency - 50) / 50
            start_color, end_color = colors[50], colors[100]
        r = int(start_color[0] + (end_color[0] - start_color[0]) * ratio)
        g = int(start_color[1] + (end_color[1] - start_color[1]) * ratio)
        b = int(start_color[2] + (end_color[2] - start_color[2]) * ratio)
        return f"rgb({r},{g},{b})"

    df = pd.DataFrame(gantt_data)
    df["Color"] = df.apply(
        lambda row: get_color(row["Learning Efficiency"], row["Resource"]), axis=1
    )
    df.sort_values(by=["Subject", "Topic", "Start"], inplace=True)
    df["Task"] = df["Task"].astype("category")
    df["Task"] = df["Task"].cat.set_categories(df["Task"].unique())

    # Exact original Plotly figure configuration from ChatGPT o1
    fig = px.timeline(
        df,
        x_start="Start",
        x_end="Finish",
        y="Task",
        color="Color",
        text="Text",
        hover_data=["HoverText"],
        color_discrete_map="identity",
    )

    fig.update_layout(
        yaxis_title="",
        xaxis_title="",
        yaxis=dict(categoryorder="array", categoryarray=df["Task"].unique()),
        template="plotly_dark",
        bargap=0.2,
    )

    today_dt = datetime.datetime.combine(today, datetime.time.min)
    filter_dt = datetime.datetime.combine(start_date_filter, datetime.time.min)
    fig.update_xaxes(
        range=[filter_dt, today_dt + datetime.timedelta(days=7)],
        type="date",
        tickformat="%b %d",
        tickangle=45,
        dtick="D1",
    )

    fig.update_traces(
        textposition="inside",
        insidetextanchor="middle",
        textfont_size=30,
        marker=dict(line=dict(color="Black", width=0.5)),
        hovertemplate="%{customdata[0]}<extra></extra>",
        textangle=0,
    )

    fig.show()


if __name__ == "__main__":
    main()
