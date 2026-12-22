"""Browser smoke test against in-process API fixtures shaped like the supplied controllers.
Not a PostgreSQL, authentication security, or end-to-end backend test.
Run with Python Playwright; set CHROMIUM_PATH for a locally installed executable.
"""
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

PUBLIC = Path(__file__).resolve().parents[2] / "public"
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(PUBLIC)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    state = {"role":None,"application":None,"registered":False,"pending":True,"present":False,"cancelled":False,"full":False}
    log = []
    future = "2035-05-10T02:30:00.000Z"
    member_event = {"eventId":11,"name":"DS-07 Upcoming A","description":"<script>not code</script>","startTime":future,"place":"Test venue","capacity":2,"registeredCount":0,"isFull":False}
    started = {**member_event,"eventId":22,"name":"DS-07 Started","startTime":"2025-05-10T01:00:00.000Z","capacity":10,"registeredCount":1,"status":"STARTED","canEdit":False,"canCancel":False,"canViewAttendance":True}
    member = {"id":5,"fullName":"Test User A","studentId":"TEST-MEMBER-001","email":"member1@example.edu","joinedAt":"2025-01-01","eventsAttended":1,"status":"ACTIVE"}

    def mock(route):
        request = route.request
        path = request.url[len(base):].split("?")[0]
        method = request.method
        body = request.post_data_json if method in ("POST","PUT") and request.post_data else None
        log.append((method,path,body))
        def reply(data, status=200):
            route.fulfill(status=status, content_type="application/json", body=json.dumps(data))
        upcoming = {**member_event,"registeredCount":2 if state["full"] else int(state["registered"]),"isFull":state["full"],"registeredByMe":state["registered"],"isNext":True}
        admin_event = {**upcoming,"status":"CANCELLED" if state["cancelled"] else "UPCOMING","canEdit":not state["cancelled"],"canCancel":not state["cancelled"],"canViewAttendance":False}
        pending = {"count":int(state["pending"]),"items":[{"id":17,"applicantName":"Test Applicant","studentId":"TEST-GUEST-002","universityEmail":"guest2@example.edu","submittedAt":"2026-01-01T00:00:00Z"}] if state["pending"] else []}
        if path == "/api/auth/me":
            if not state["role"]: return reply({"code":"NOT_AUTHENTICATED","message":"Not authenticated."},401)
            return reply({"fullName":"Test <User>","email":"member1@example.edu","status":state["role"],"studentId":"TEST-MEMBER-001" if state["role"]=="MEMBER" else None,"joinedAt":"2025-01-01"})
        if path == "/api/auth/login":
            if body["password"] != "Abc12345": return reply({"code":"INVALID_CREDENTIALS","message":"Invalid credentials."},401)
            state["role"] = "MEMBER"
            return reply({"user":{"fullName":"Test User","status":"MEMBER"},"next":"/member/events.html"})
        if path == "/api/auth/register": return reply({"message":"Account created."},201)
        if path == "/api/auth/logout":
            state["role"] = None
            return reply({"next":"/login.html"})
        if path == "/api/events/public": return reply([member_event])
        if path == "/api/events/upcoming": return reply([upcoming])
        if path == "/api/events/11/registrations" and method=="POST":
            if state["full"]: return reply({"code":"EVENT_FULL","message":"This event is full."},409)
            state["registered"]=True
            return reply({"registrationId":9},201)
        if path == "/api/registrations/mine":
            return reply({"registrations":[{"registrationId":9,"eventName":member_event["name"],"startTime":future,"status":"Registered","canCancel":True}] if state["registered"] else [],"eventsAttended":1,"attendanceRate":100,"upcomingRegistrations":int(state["registered"]),"history":[{"eventName":started["name"],"startTime":started["startTime"],"status":"Attended"}]})
        if path == "/api/registrations/9" and method=="DELETE":
            state["registered"]=False; return reply({"eventId":11})
        if path == "/api/applications/mine": return reply({"application":state["application"]})
        if path == "/api/applications" and method=="POST":
            state["application"]={**body,"status":"PENDING","submittedAt":"2026-01-01T00:00:00Z","decidedAt":None}
            return reply({"id":4,"status":"PENDING"},201)
        if path == "/api/applications/pending": return reply(pending)
        if path in ("/api/applications/17/approve","/api/applications/17/reject"):
            state["pending"]=False
            return reply({"id":17,"status":"APPROVED" if path.endswith("approve") else "REJECTED"})
        if path == "/api/admin/overview":
            return reply({"pendingRequests":pending["count"],"members":1,"nextEvent":admin_event,"upcomingEvents":[admin_event]})
        if path == "/api/admin/members":
            return reply({"items":[member],"total":1})
        if path == "/api/admin/events":
            if method=="POST": return reply({"id":99},201)
            return reply([admin_event,started])
        if path == "/api/admin/events/11":
            if method=="PUT": return reply({"id":11})
            return reply(admin_event)
        if path == "/api/admin/events/11/cancel":
            state["cancelled"]=True; return reply({"eventId":11,"affectedRegistrations":0})
        if path == "/api/admin/events/22/attendance":
            return reply({"event":{"id":22,"name":started["name"],"startTime":started["startTime"],"place":started["place"],"capacity":10},"summary":{"present":int(state["present"]),"registered":1},"rows":[{"registrationId":20,"memberName":"Test User A","studentId":"TEST-MEMBER-001","status":"PRESENT" if state["present"] else "ABSENT"}]})
        if path in ("/api/admin/registrations/20/checkin","/api/admin/registrations/20/undo"):
            state["present"]=path.endswith("checkin")
            return reply({"registrationId":20,"status":"PRESENT" if state["present"] else "ABSENT","present":int(state["present"]),"registered":1})
        return reply({"message":"Unexpected mock endpoint: "+path},500)

    try:
        with sync_playwright() as p:
            options = {"headless":True,"args":["--no-sandbox","--disable-dev-shm-usage"]}
            if os.environ.get("CHROMIUM_PATH"):
                options["executable_path"]=os.environ["CHROMIUM_PATH"]
            browser=p.chromium.launch(**options)
            page=browser.new_page(viewport={"width":1440,"height":900})
            page.route("**/api/**",mock)
            js_errors=[]
            page.on("pageerror",lambda exc:js_errors.append(str(exc)))
            def goto(path):
                page.goto(base+path)
            def click(text):
                page.get_by_role("button",name=text,exact=True).click()
            def seen(text):
                expect(page.get_by_text(text,exact=True).first).to_be_visible()
            goto("/index.html"); seen("DS-07 Upcoming A")
            page.get_by_role("link",name="Log in",exact=True).click()
            page.locator("#email").fill("member1@example.edu")
            page.locator("#password").fill("wrong-password")
            click("Log in"); seen("Invalid credentials.")
            page.locator("#password").fill("Abc12345")
            click("Log in"); page.wait_for_url("**/member/events.html"); seen("DS-07 Upcoming A"); seen("Test <User>")
            # Simulate stale capacity state only after render.
            state["full"]=True
            page.get_by_role("button",name="Register for DS-07 Upcoming A").click()
            seen("This event is full.")
            expect(page.get_by_role("button",name="Full for DS-07 Upcoming A")).to_be_disabled()
            state["full"]=False; goto("/member/events.html")
            page.get_by_role("button",name="Register for DS-07 Upcoming A").click()
            expect(page.get_by_role("button",name="Registered for DS-07 Upcoming A")).to_be_disabled()
            goto("/member/record.html"); seen("DS-07 Upcoming A")
            count=len([x for x in log if x[:2]==("DELETE","/api/registrations/9")])
            click("Cancel"); click("Keep registration")
            expect(page.get_by_role("dialog")).not_to_be_visible()
            assert len([x for x in log if x[:2]==("DELETE","/api/registrations/9")])==count
            click("Cancel"); click("Yes, cancel registration"); seen("Cancelled successfully!")
            click("OK"); seen("No upcoming registrations.")
            goto("/member/profile.html"); seen("TEST-MEMBER-001")
            page.locator(".profile-card [data-logout]").click(); click("Log out")
            page.wait_for_url("**/login.html")
            goto("/signup.html")
            page.locator("#fullName").fill("Test Signup"); page.locator("#email").fill("guest1@example.edu")
            page.locator("#password").fill("Abc12345"); page.locator("#confirm").fill("Abc12345")
            click("Create account"); page.wait_for_url("**/login.html?result=account-created")
            seen("Account created. Please log in.")
            state["role"]="GUEST"; goto("/index.html")
            page.get_by_role("link",name="Apply to join",exact=True).first.click()
            page.locator("#studentId").fill("TEST-GUEST-001")
            page.locator("#universityEmail").fill("guest1@example.edu")
            click("Submit"); page.wait_for_url("**/application-status.html"); seen("Pending"); seen("TEST-GUEST-001")
            state["application"]["status"]="REJECTED"; goto("/application-status.html"); seen("Rejected"); seen("Apply again")
            state["role"]="MEMBER"; state["application"]["status"]="APPROVED"; goto("/application-status.html"); seen("Approved"); seen("Go to events")
            state["role"]="CLUB_ADMIN"; goto("/board/overview.html"); seen("Test Applicant")
            expect(page.locator(".kpi > strong").nth(3)).to_have_text("0%")
            page.get_by_role("button",name="Approve Test Applicant").click(); seen("No pending applications.")
            goto("/board/members.html"); seen("TEST-MEMBER-001")
            page.locator("#member-search").fill("TEST")
            page.wait_for_timeout(400)
            assert any(path=="/api/admin/members" for _,path,_ in log)
            goto("/board/events.html")
            expect(page.get_by_role("link",name="View",exact=True)).to_have_count(1)
            page.get_by_role("link",name="Edit",exact=True).click(); page.wait_for_url("**/board/edit-event.html?id=11")
            expect(page.locator("#time")).to_have_value("09:30")
            page.locator("#capacity").fill("3"); click("Save changes"); page.wait_for_url("**/board/events.html?result=event-updated")
            update=[b for method,path,b in log if method=="PUT" and path=="/api/admin/events/11"][-1]
            assert update["name"]==member_event["name"] and update["startTime"]==future and update["capacity"]==3
            page.get_by_role("link",name="Create event").click()
            page.locator("#eventName").fill("Test created")
            page.locator("#date").fill("2035-06-01"); page.locator("#time").fill("12:00")
            page.locator("#place").fill("Test venue"); page.locator("#capacity").fill("10")
            click("Create event"); page.wait_for_url("**/board/events.html?result=event-created")
            created=[b for method,path,b in log if method=="POST" and path=="/api/admin/events"][-1]
            assert created["startTime"]=="2035-06-01T05:00:00.000Z"
            click("Cancel"); click("Yes, cancel event"); seen("Cancelled successfully!"); click("OK"); seen("Cancelled")
            page.get_by_role("link",name="View",exact=True).click(); page.wait_for_url("**/board/attendance.html?id=22")
            expect(page.get_by_role("button",name="Check-in for Test User A")).to_be_disabled()
            click("Open check-in"); page.get_by_role("button",name="Check-in for Test User A").click(); seen("Present")
            page.get_by_role("button",name="Undo for Test User A").click(); seen("Absent")
            goto("/board/participation.html"); seen("DS-07 Started")
            # Client role check is a safety net, not proof of server authorization.
            state["role"]="GUEST"; goto("/member/events.html"); page.wait_for_url("**/403.html")
            goto("/session-expired.html"); seen("Session expired")
            # Responsive visual sanity: one representative mobile page.
            state["role"]="MEMBER"; page.set_viewport_size({"width":390,"height":844}); goto("/member/events.html"); seen("DS-07 Upcoming A")
            print("PASS: 17-page package, representative API UI flows, validation, cancellation, roles, attendance, UTC+7 fields and mobile render.")
            assert not js_errors, js_errors
            if os.environ.get("TASK18_SCREENSHOT"):
                page.screenshot(path=os.environ["TASK18_SCREENSHOT"],full_page=True)
            browser.close()
    finally:
        server.shutdown()

if __name__=="__main__":
    main()
