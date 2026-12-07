import os
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

def fit_diagram(fig, ax):
    fig.canvas.draw()
    renderer=fig.canvas.get_renderer()
    for t in ax.texts:
        bounds=getattr(t,'_fit_bounds',None)
        if not bounds:continue
        w,h=bounds;x,y=t.get_position()
        p1=ax.transData.transform((x-w/2,y-h/2));p2=ax.transData.transform((x+w/2,y+h/2))
        box=t.get_window_extent(renderer);ratio=min((p2[0]-p1[0])/max(box.width,1),(p2[1]-p1[1])/max(box.height,1),1)
        if ratio<1:t.set_fontsize(t.get_fontsize()*ratio*.97)

from matplotlib.patches import FancyBboxPatch, Circle, Ellipse, Rectangle, Polygon

# Ensure output directory exists
OUT_DIR = str(Path(__file__).resolve().parents[1] / '.document-review' / 'standard_uml')
os.makedirs(OUT_DIR, exist_ok=True)

# Common styling constants for Pure Black & White Academic Standard
FONT_FAMILY = 'DejaVu Sans'
plt.rcParams['font.sans-serif'] = [FONT_FAMILY, 'Arial', 'Helvetica']
plt.rcParams['axes.edgecolor'] = 'black'
plt.rcParams['axes.linewidth'] = 1.2

def draw_actor(ax, x, y, label, scale=0.85):
    """Draw a standard UML stick figure actor."""
    r = 0.18 * scale
    head = Circle((x, y + 0.55 * scale), r, facecolor='white', edgecolor='black', linewidth=1.4, zorder=5)
    ax.add_patch(head)
    ax.plot([x, x], [y + 0.55 * scale - r, y + 0.1 * scale], color='black', linewidth=1.4, zorder=5)
    ax.plot([x - 0.3 * scale, x + 0.3 * scale], [y + 0.32 * scale, y + 0.32 * scale], color='black', linewidth=1.4, zorder=5)
    ax.plot([x, x - 0.25 * scale], [y + 0.1 * scale, y - 0.3 * scale], color='black', linewidth=1.4, zorder=5)
    ax.plot([x, x + 0.25 * scale], [y + 0.1 * scale, y - 0.3 * scale], color='black', linewidth=1.4, zorder=5)
    ax.text(x, y - 0.48 * scale, label, ha='center', va='top', fontsize=8.2, fontweight='bold', color='black', zorder=6)

def draw_usecase(ax, x, y, w, h, text, fontsize=7.4):
    """Draw a standard UML Use Case oval."""
    ellipse = Ellipse((x, y), w, h, facecolor='white', edgecolor='black', linewidth=1.3, zorder=4)
    ax.add_patch(ellipse)
    t=ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=6)
    t._fit_bounds=(w*.88,h*.85)

def draw_dashed_arrow(ax, x1, y1, x2, y2, label="", label_pos=0.5, label_offset=0.15):
    """Draw a standard UML stereotype dashed arrow with clear label."""
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle="->", linestyle="dashed", color="black", lw=1.2), zorder=4)
    if label:
        mx = x1 + (x2 - x1) * label_pos
        my = y1 + (y2 - y1) * label_pos
        ax.text(mx, my + label_offset, label, ha='center', va='center', fontsize=7.2, fontstyle='italic',
                bbox=dict(boxstyle='square,pad=0.15', facecolor='white', edgecolor='none'), zorder=8)

def draw_solid_line(ax, x1, y1, x2, y2):
    """Draw a standard UML actor-usecase association line."""
    ax.plot([x1, x2], [y1, y2], color='black', linewidth=1.1, zorder=3)


# ==============================================================================
# 1. FIGURE 2.1: Sơ đồ Use Case tổng quát toàn hệ thống
# ==============================================================================
def generate_fig2_1():
    fig, ax = plt.subplots(figsize=(7.8, 9.3), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    boundary = Rectangle((2.5, 0.4), 6.8, 8.8, fill=False, edgecolor='black', linewidth=1.8, linestyle='-', zorder=2)
    ax.add_patch(boundary)
    ax.text(2.65, 8.95, "CARSHARE – NỀN TẢNG CHO THUÊ XE", fontsize=11, fontweight='bold', color='black', zorder=10)

    # Human Actors
    draw_actor(ax, 1.1, 7.8, "Khách vãng lai\n(Guest)", scale=0.85)
    draw_actor(ax, 1.1, 4.6, "Khách thuê xe\n(Renter)", scale=0.85)
    draw_actor(ax, 1.1, 1.4, "Chủ sở hữu xe\n(Owner)", scale=0.85)
    draw_actor(ax, 10.8, 7.8, "Quản trị viên\n(Admin)", scale=0.85)

    # External Systems - Perfectly aligned with UC06 and UC08!
    box_vietqr = Rectangle((9.8, 3.4), 2.1, 0.9, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_vietqr)
    ax.text(10.85, 4.02, "<<actor>>", ha='center', va='center', fontsize=8.8, fontstyle='italic', color='black', zorder=10)
    ax.text(10.85, 3.70, "Thanh toán\nSandbox", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    box_keyless = Rectangle((9.8, 1.65), 2.1, 0.9, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_keyless)
    ax.text(10.85, 2.27, "<<actor>>", ha='center', va='center', fontsize=8.8, fontstyle='italic', color='black', zorder=10)
    ax.text(10.85, 1.95, "Keyless\nSimulator", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    # Left Column: x = 4.1, width = 2.7, height = 0.54
    ucs_left = [
        ("UC01", 4.1, 8.4, 2.7, 0.54, "UC01: Đăng ký /\nĐăng nhập"),
        ("UC02", 4.1, 7.5, 2.7, 0.54, "UC02: Nộp thông tin GPLX"),
        ("UC03", 4.1, 6.6, 2.7, 0.54, "UC03: Tìm kiếm & Xem\nchi tiết xe"),
        ("UC04", 4.1, 5.7, 2.7, 0.54, "UC03.1: Xem báo giá"),
        ("UC05", 4.1, 4.8, 2.7, 0.54, "UC04.1: Tạo booking,\ngiữ lịch"),
        ("UC06", 4.1, 3.85, 2.7, 0.54, "UC09: Thanh toán Sandbox"),
        ("UC07", 4.1, 2.95, 2.7, 0.54, "UC05.1: Checklist\nnhận xe"),
        ("UC08", 4.1, 2.1, 2.7, 0.54, "UC05.2: Keyless\nLOCK / UNLOCK"),
        ("UC09", 4.1, 1.2, 2.7, 0.54, "UC05.3: Checklist\ntrả xe")
    ]

    # Right Column: Engineered with dedicated open horizontal corridors at y=3.85 and y=2.1!
    ucs_right = [
        ("UC10", 7.7, 8.4, 2.8, 0.54, "UC02.1: Admin\nduyệt KYC"),
        ("UC12", 7.7, 6.5, 2.8, 0.54, "UC08.1: Đăng xe\nvà album ảnh"),
        ("UC13", 7.7, 5.6, 2.8, 0.54, "UC08.2: Giá và\nlịch bận"),
        ("UC14", 7.7, 4.7, 2.8, 0.54, "UC04.2: Duyệt / từ chối\nbooking"),
        # Open corridor at y = 3.85 (VietQR arrow goes straight across!)
        ("UC15", 7.7, 3.0, 2.8, 0.54, "UC06: Quyết toán\ntiền cọc"),
        # Open corridor at y = 2.1 (Keyless arrow goes straight across!)
        ("UC16", 7.7, 1.2, 2.8, 0.54, "UC07: Đánh giá\nhai chiều")
    ]

    for code, x, y, w, h, text in ucs_left + ucs_right:
        draw_usecase(ax, x, y, w, h, text, fontsize=8.8)

    # Guest Associations
    draw_solid_line(ax, 1.4, 8.0, 2.75, 8.4)  # to UC01
    draw_solid_line(ax, 1.4, 7.6, 2.75, 6.6)  # to UC03

    draw_solid_line(ax, 1.4, 7.5, 2.75, 5.7)

    # Renter Associations
    draw_solid_line(ax, 1.4, 5.1, 2.75, 6.6)  # to UC03
    draw_solid_line(ax, 1.4, 4.9, 2.75, 5.7)  # to UC04
    draw_solid_line(ax, 1.4, 4.7, 2.75, 4.8)  # to UC05
    draw_solid_line(ax, 1.4, 4.5, 2.75, 3.85) # to UC06
    draw_solid_line(ax, 1.4, 4.3, 2.75, 2.95) # to UC07
    draw_solid_line(ax, 1.4, 4.1, 2.75, 2.1)  # to UC08
    draw_solid_line(ax, 1.4, 3.9, 2.75, 1.2)  # to UC09
    
    draw_solid_line(ax, 1.4, 5.2, 2.75, 7.5)
    draw_solid_line(ax, 1.4, 1.7, 2.75, 7.5)
    # Renter to UC16 (reviews) - routes cleanly
    ax.plot([1.4,2.0,2.0,6.0,6.0,6.3],[4.4,4.4,.80,.80,1.2,1.2],color='black',linewidth=1.1,zorder=3)

    # Owner connects to UC12, UC13, UC14, UC15, UC16 via central corridor (x = 5.9)
    ax.plot([1.4, 1.8, 5.9, 5.9, 6.3], [1.4, 0.65, 0.65, 6.5, 6.5], color='black', linewidth=1.1, zorder=3)
    ax.plot([5.9, 6.3], [5.6, 5.6], color='black', linewidth=1.1, zorder=3) # to UC13
    ax.plot([5.9, 6.3], [4.7, 4.7], color='black', linewidth=1.1, zorder=3) # to UC14
    ax.plot([5.9, 6.3], [3.0, 3.0], color='black', linewidth=1.1, zorder=3) # to UC15
    ax.plot([5.9, 6.3], [1.2, 1.2], color='black', linewidth=1.1, zorder=3) # to UC16

    # Admin Associations
    draw_solid_line(ax, 10.5, 8.0, 9.1, 8.4)  # to UC10

    # External System Dashed Arrows (STRAIGHT HORIZONTAL LINES THROUGH CLEAR CORRIDORS!)
    draw_solid_line(ax, 5.45, 3.85, 9.8, 3.85)
    draw_solid_line(ax, 5.45, 2.1, 9.8, 2.1)

    ax.set_xlim(0.1, 12.2)
    ax.set_ylim(0.2, 9.6)
    out_path = os.path.join(OUT_DIR, "fig2_1_usecase_general.png")
    fit_diagram(fig,ax)
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.1: {out_path}")


# ==============================================================================
# 2. FIGURE 2.2: Sơ đồ Use Case phân rã phân hệ Đặt xe & Bàn giao Keyless
# ==============================================================================
def generate_fig2_2():
    fig, ax = plt.subplots(figsize=(7.8, 9.3), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    boundary = Rectangle((2.3, 0.4), 6.7, 8.8, fill=False, edgecolor='black', linewidth=1.8, zorder=2)
    ax.add_patch(boundary)
    ax.text(5.65, 8.85, "PHÂN HỆ ĐẶT XE VÀ THANH TOÁN\nBÀN GIAO XE QUA KEYLESS", fontsize=9.2, fontweight='bold', color='black', ha='center', va='center', zorder=10)

    # Human Actors
    draw_actor(ax, 1.1, 4.8, "Khách thuê\n(Renter)", scale=0.9)
    draw_actor(ax, 10.6, 3.7, "Chủ xe\n(Owner)", scale=0.9)

    # External Systems (Properly spaced outside boundary)
    box_vietqr = Rectangle((9.4, 5.2), 2.4, 0.88, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_vietqr)
    ax.text(10.6, 5.76, "<<actor>>", ha='center', va='center', fontsize=8.8, fontstyle='italic', color='black', zorder=10)
    ax.text(10.6, 5.46, "Thanh toán\nSandbox", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    box_keyless = Rectangle((9.4, 1.45), 2.4, 0.88, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_keyless)
    ax.text(10.6, 2.01, "<<actor>>", ha='center', va='center', fontsize=8.8, fontstyle='italic', color='black', zorder=10)
    ax.text(10.6, 1.71, "Keyless\nSimulator", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    # --- ROW 1 (y = 8.1): Pricing Quote & Voucher ---
    draw_usecase(ax, 3.75, 8.1, 2.5, 0.58, "UC03.1: Xem báo giá\n(Pricing Quote)", fontsize=8.8)
    draw_usecase(ax, 7.35, 8.1, 2.5, 0.58, "Áp dụng mã ưu đãi\n(Promotion Voucher)", fontsize=8.8)
    draw_dashed_arrow(ax, 6.1, 8.1, 5.0, 8.1, label="<<extend>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 2 (y = 6.9): Create Booking & GiST Lock ---
    draw_usecase(ax, 3.75, 6.9, 2.5, 0.58, "UC04.1: Tạo booking\n(Create Booking)", fontsize=8.8)
    draw_usecase(ax, 7.35, 6.9, 2.5, 0.58, "Khóa dải lịch nguyên tử\n(GiST Exclusion Lock)", fontsize=8.8)
    draw_dashed_arrow(ax, 5.0, 6.9, 6.1, 6.9, label="<<include>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 3 (y = 5.6): Payment & Direct VietQR Call ---
    draw_usecase(ax, 3.75, 5.6, 2.5, 0.58, "UC09: Thanh toán chuyến đi\n(FULL_PAYMENT Sandbox)", fontsize=8.8)
    draw_solid_line(ax, 5.0, 5.6, 9.4, 5.6)

    # --- ROW 4 (y = 4.4): Owner Approval & Auto Refund ---
    draw_usecase(ax, 7.35, 4.4, 2.5, 0.58, "UC04.2: Duyệt / Từ chối\n(Approve / Reject)", fontsize=8.8)
    draw_usecase(ax, 3.75, 4.4, 2.5, 0.58, "Hủy / hết hạn booking\nHoàn tiền Sandbox", fontsize=8.8)
    # Cancellation/expiry is a separate booking flow, not an extension of approval.
    draw_solid_line(ax, 1.4, 4.8, 2.5, 4.4)

    # --- ROW 5 (y = 3.2): Check-in & S3 Photo Upload ---
    draw_usecase(ax, 3.75, 3.2, 2.5, 0.58, "UC05.1: Biên bản nhận xe\n(CHECK_IN)", fontsize=8.8)
    draw_usecase(ax, 7.35, 3.2, 2.5, 0.58, "Tải ảnh, ODO, nhiên liệu\n(S3 + checklist)", fontsize=8.8)
    draw_dashed_arrow(ax, 5.0, 3.2, 6.1, 3.2, label="<<include>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 6 (y = 2.0): Keyless Unlock & Lock ---
    draw_usecase(ax, 3.75, 2.0, 2.5, 0.58, "UC05.2: Mở khóa mô phỏng\n(UNLOCK)", fontsize=8.8)
    draw_usecase(ax, 7.35, 2.0, 2.5, 0.58, "UC05.2: Khóa mô phỏng\n(LOCK)", fontsize=8.8)
    draw_solid_line(ax, 8.6, 2.0, 9.4, 1.9)
    ax.plot([5.0,5.6,5.6,9.2,9.4],[2.0,2.0,1.5,1.5,1.75],color="black",lw=1.1,zorder=3)

    # --- ROW 7 (y = 0.95): Check-out & Settlement ---
    draw_usecase(ax, 3.75, 0.95, 2.5, 0.58, "UC05.3: Biên bản trả xe\n(CHECK_OUT)", fontsize=8.8)
    draw_usecase(ax, 7.35, 0.95, 2.5, 0.58, "UC06: Quyết toán cọc\n(Sau COMPLETED)", fontsize=8.8)

    # Renter Associations
    draw_solid_line(ax, 1.4, 5.3, 2.5, 8.1)  # to UC04
    draw_solid_line(ax, 1.4, 5.1, 2.5, 6.9)  # to UC05
    draw_solid_line(ax, 1.4, 4.9, 2.5, 5.6)  # to UC06
    draw_solid_line(ax, 1.4, 4.7, 2.5, 3.2)  # to UC07
    draw_solid_line(ax, 1.4, 4.5, 2.5, 2.0)  # to UC08
    draw_solid_line(ax, 1.4, 4.3, 2.5, 0.95) # to UC10

    ax.plot([10.3,9.15,3.75,3.75],[3.9,3.9,3.9,4.11],color="black",lw=1.1,zorder=3)

    # Owner Associations
    draw_solid_line(ax, 10.3, 3.9, 8.6, 4.4)  # to UC14
    # Owner cannot send LOCK/UNLOCK. Renter is associated with LOCK as well.
    ax.plot([1.4, 1.8, 7.35, 7.35], [4.35, 2.45, 2.45, 2.29], color="black", linewidth=1.1, zorder=3)
    draw_solid_line(ax, 10.3, 3.3, 8.6, 0.95) # to UC15

    ax.set_xlim(0.1, 12.2)
    ax.set_ylim(0.2, 9.6)
    out_path = os.path.join(OUT_DIR, "fig2_2_usecase_booking.png")
    fit_diagram(fig,ax)
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.2: {out_path}")


# ==============================================================================
# 3. FIGURE 2.3: Sơ đồ Hoạt động (UML Activity Diagram) Báo giá & Khóa lịch GiST
# ==============================================================================
def generate_fig2_3():
    fig, ax = plt.subplots(figsize=(7.8, 8.1), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    ax.plot([0.5, 10.3], [9.1, 9.1], color='black', linewidth=1.5)
    ax.plot([0.5, 10.3], [8.5, 8.5], color='black', linewidth=1.5)
    ax.plot([0.5, 0.5], [0.4, 9.1], color='black', linewidth=1.5)
    ax.plot([3.7, 3.7], [0.4, 9.1], color='black', linewidth=1.2)
    ax.plot([7.1, 7.1], [0.4, 9.1], color='black', linewidth=1.2)
    ax.plot([10.3, 10.3], [0.4, 9.1], color='black', linewidth=1.5)
    ax.plot([0.5, 10.3], [0.4, 0.4], color='black', linewidth=1.5)

    ax.text(2.1, 8.75, "Khách thuê / Web", ha='center', va='center', fontsize=8.2, fontweight='bold')
    ax.text(5.4, 8.75, "Backend (NestJS API)", ha='center', va='center', fontsize=8.2, fontweight='bold')
    ax.text(8.7, 8.75, "PostgreSQL", ha='center', va='center', fontsize=8.2, fontweight='bold')

    def draw_action(ax, x, y, w, h, text, fontsize=7.5):
        box = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.08,rounding_size=0.15",
                             facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(box)
        t=ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=5)
        t._fit_bounds=(w*.94,h*.90)

    def draw_decision(ax, x, y, w, h, text="", fontsize=7):
        pts = [[x, y + h/2], [x + w/2, y], [x, y - h/2], [x - w/2, y]]
        poly = Polygon(pts, closed=True, facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(poly)
        if text:
            t=ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', zorder=5)
            t._fit_bounds=(w*.64,h*.66)

    init = Circle((2.1, 8.1), 0.14, facecolor='black', edgecolor='black', zorder=5)
    ax.add_patch(init)

    draw_action(ax, 2.1, 7.3, 2.6, 0.55, "Chọn xe, địa điểm và\nkhung giờ [startAt, endAt]")
    ax.annotate("", xy=(2.1, 7.6), xytext=(2.1, 7.95), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 6.3, 2.6, 0.55, "Gửi POST /api/v1/pricing/quote\n(Kèm mã Voucher nếu có)")
    ax.annotate("", xy=(2.1, 6.6), xytext=(2.1, 7.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 6.3, 2.8, 0.55, "PricingService kiểm tra tham số;\nđọc dữ liệu xe / lịch")
    ax.annotate("", xy=(4.0, 6.3), xytext=(3.4, 6.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 6.3, 2.6, 0.55, "Truy vấn Vehicle và\nVehicleCalendar active")
    ax.annotate("", xy=(7.4, 6.3), xytext=(6.8, 6.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 5.3, 2.8, 0.55, "PricingService tính quote;\ncọc 5 / 10 / 15 triệu")
    ax.annotate("", xy=(6.8, 5.3), xytext=(8.7, 6.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 5.3, 2.6, 0.55, "Hiển thị tóm tắt chi phí & tiền cọc;\nNhấn 'Xác nhận đặt xe'")
    ax.annotate("", xy=(3.4, 5.3), xytext=(4.0, 5.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 4.3, 2.6, 0.55, "Sinh Idempotency-Key;\nGửi POST /api/v1/bookings")
    ax.annotate("", xy=(2.1, 4.6), xytext=(2.1, 5.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 4.3, 2.8, 0.55, "Kiểm KYC, owner, key;\ntính lại quote và đối chiếu giá")
    ax.annotate("", xy=(4.0, 4.3), xytext=(3.4, 4.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 4.3, 2.6, 0.55, "Tx: UPDATE Vehicle.version;\nINSERT Booking, Snapshot\nvà VehicleCalendar")
    ax.annotate("", xy=(7.4, 4.3), xytext=(6.8, 4.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_decision(ax, 8.7, 3.2, 1.4, 0.7, "Xung đột\nGiST?")
    ax.annotate("", xy=(8.7, 3.55), xytext=(8.7, 4.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 2.1, 2.5, 0.55, "ROLLBACK transaction;\nSQLSTATE 23P01")
    ax.annotate("", xy=(8.7, 2.4), xytext=(8.7, 2.85), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(8.8, 2.95, "[Có xung đột]", fontsize=7, color='black',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    draw_action(ax, 5.4, 3.2, 2.8, 0.6, "Transaction COMMIT;\ntrả BookingDto (HTTP 201)")
    ax.annotate("", xy=(6.8, 3.2), xytext=(8.0, 3.2), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(7.4, 3.35, "[Trống lịch]", fontsize=7, color='black',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    draw_action(ax, 2.1, 3.2, 2.6, 0.55, "Nhận booking HTTP 201;\nchuẩn bị thanh toán")
    ax.annotate("", xy=(3.4,3.2), xytext=(4.0,3.2), arrowprops=dict(arrowstyle="->",color="black",lw=1.2))

    draw_action(ax, 5.4, 2.1, 2.8, 0.55, "Tạo payment intent;\ntrả PaymentResponseDto")
    ax.annotate("", xy=(2.1, 2.4), xytext=(2.1, 2.9), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 2.1, 2.6, 0.55, "POST payments/create-intent\n(FULL_PAYMENT, riêng)")
    ax.annotate("", xy=(4.0, 2.1), xytext=(3.4, 2.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    circle_out = Circle((2.1, 0.5), 0.16, facecolor='white', edgecolor='black', linewidth=1.2, zorder=5)
    circle_in = Circle((2.1, 0.5), 0.10, facecolor='black', edgecolor='black', zorder=6)
    ax.add_patch(circle_out)
    ax.add_patch(circle_in)
    ax.annotate("", xy=(2.1, 0.68), xytext=(2.1, 0.83), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 1.15, 2.6, 0.48, "Hiển thị QR thanh toán;\nhạn chờ 15 phút")
    ax.plot([5.4,5.4,3.55,3.55],[1.825,1.6,1.6,1.15],color='black',lw=1.2)
    ax.annotate("",xy=(3.4,1.15),xytext=(3.55,1.15),arrowprops=dict(arrowstyle="->",color="black",lw=1.2))
    draw_action(ax,5.4,1.15,2.8,0.48,"API ánh xạ lỗi thành HTTP 409")
    ax.annotate("",xy=(6.8,1.15),xytext=(8.7,1.8),arrowprops=dict(arrowstyle="->",color="black",lw=1.2))
    ax.plot([5.4,5.4],[0.83,0.5],color='black',lw=1.2)
    ax.annotate("",xy=(2.28,0.5),xytext=(5.4,0.5),arrowprops=dict(arrowstyle="->",color="black",lw=1.2))

    ax.set_xlim(0.3, 10.5)
    ax.set_ylim(0.1, 9.4)
    out_path = os.path.join(OUT_DIR, "fig2_3_activity_pricing_calendar.png")
    fit_diagram(fig,ax)
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.3: {out_path}")


# ==============================================================================
# 4. FIGURE 2.4: Sơ đồ Hoạt động (Activity Diagram) Bàn giao Keyless & Quyết toán
# ==============================================================================
def generate_fig2_4():
    fig, ax = plt.subplots(figsize=(7.8,10.6),dpi=300)
    ax.axis('off'); fig.patch.set_facecolor('white')
    xs=[0.5,3.2,6.0,8.4,10.7]
    for x in xs:ax.plot([x,x],[0.45,14.1],color='black',lw=1.2)
    for y in [0.45,13.45,14.1]:ax.plot([0.5,10.7],[y,y],color='black',lw=1.3)
    for x,t in [(1.85,'Khách thuê (Renter)'),(4.6,'Backend và S3'),(7.2,'Keyless Simulator'),(9.55,'Chủ xe (Owner)')]:
        ax.text(x,13.77,t,ha='center',va='center',fontsize=8.8,fontweight='bold')
    def draw_action(ax, x, y, w, h, text, fontsize=7.2):
        box = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.06,rounding_size=0.12",
                             facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(box)
        t=ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=5)
        t._fit_bounds=(w*.94,h*.90)

    def draw_decision(ax, x, y, w, h, text="", fontsize=7):
        pts = [[x, y + h/2], [x + w/2, y], [x, y - h/2], [x - w/2, y]]
        poly = Polygon(pts, closed=True, facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(poly)
        if text:
            t=ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', zorder=5)
            t._fit_bounds=(w*.64,h*.66)


    def arrow(a,b,label='',pos=None):
        ax.annotate('',xy=b,xytext=a,arrowprops=dict(arrowstyle='->',color='black',lw=1.2),zorder=3)
        if label:
            x,y=pos or ((a[0]+b[0])/2,(a[1]+b[1])/2)
            ax.text(x,y,label,ha='center',va='center',fontsize=7.2,bbox=dict(facecolor='white',edgecolor='none',pad=0.7),zorder=7)
    def action(x,y,text,w=2.4):draw_action(ax,x,y,w,0.57,text,fontsize=8.1)
    def merge(x,y):draw_decision(ax,x,y,0.21,0.18)
    ax.add_patch(Circle((1.85,12.97),0.12,color='black'))
    merge(1.85,12.45);arrow((1.85,12.85),(1.85,12.54))
    action(1.85,11.8,'Chụp 4 góc ảnh;\nnhập ODO, nhiên liệu')
    arrow((1.85,12.36),(1.85,12.09))
    action(4.6,11.8,'Upload / verify S3;\nPUT checklist CHECK_IN',2.5)
    arrow((3.05,11.8),(3.35,11.8))
    draw_decision(ax,4.6,10.7,1.5,0.68,'Đủ 4 ảnh,\nODO, nhiên liệu?',fontsize=7.6)
    arrow((4.6,11.51),(4.6,11.04))
    action(1.85,10.7,'Bổ sung / sửa dữ liệu')
    arrow((3.85,10.7),(3.05,10.7),'[Chưa đủ]',(3.47,10.93))
    ax.plot([0.65,0.65],[10.7,12.45],color='black',lw=1.2)
    arrow((0.65,12.45),(1.745,12.45))
    action(4.6,9.65,'Finalize CHECK_IN;\nkhóa nội dung biên bản',2.5)
    arrow((4.6,10.36),(4.6,9.94),'[Đủ]',(5.0,10.1))
    action(1.85,8.55,'Gửi UNLOCK kèm\nIdempotency-Key')
    arrow((3.35,9.65),(1.85,8.84))
    action(4.6,8.55,'Kiểm renter, trạng thái, giờ;\nkeyless-operations',2.5)
    arrow((3.05,8.55),(3.35,8.55))
    action(7.2,8.55,'UNLOCK\n→ SUCCESS',2.1)
    arrow((5.85,8.55),(6.15,8.55))
    action(4.6,7.45,'Ghi SUCCESS; chuyển\nIN_PROGRESS',2.5)
    arrow((7.2,8.26),(5.85,7.45))
    action(1.85,7.45,'Thực hiện chuyến đi\n(luồng mô phỏng)')
    arrow((3.35,7.45),(3.05,7.45))
    merge(1.85,6.95);arrow((1.85,7.16),(1.85,7.04))
    action(1.85,6.4,'Trả xe; chụp 4 góc;\nnhập ODO và nhiên liệu')
    arrow((1.85,6.86),(1.85,6.69))
    action(4.6,6.4,'PUT / finalize CHECK_OUT;\nODO không giảm',2.5)
    arrow((3.05,6.4),(3.35,6.4))
    draw_decision(ax,4.6,5.3,1.5,0.68,'Dữ liệu\nhợp lệ?',fontsize=7.7)
    arrow((4.6,6.11),(4.6,5.64))
    action(1.85,5.3,'Sửa dữ liệu trả xe')
    arrow((3.85,5.3),(3.05,5.3),'[Không]',(3.47,5.55))
    ax.plot([0.65,0.65],[5.3,6.95],color='black',lw=1.2)
    arrow((0.65,6.95),(1.745,6.95))
    draw_decision(ax,1.85,4.2,1.35,0.66,'Gửi LOCK?',fontsize=7.8)
    arrow((4.6,4.96),(1.85,4.53),'[Hợp lệ]',(3.3,4.8))
    action(4.6,4.2,'Kiểm quyền / giờ;\ngửi LOCK',2.5)
    arrow((2.525,4.2),(3.35,4.2),'[Có]',(2.95,4.43))
    action(7.2,4.2,'LOCK\n→ SUCCESS',2.1)
    arrow((5.85,4.2),(6.15,4.2))
    action(1.85,3.1,'Yêu cầu hoàn tất chuyến;\nPOST .../complete')
    merge(1.85,3.65)
    arrow((1.85,3.87),(1.85,3.74),'[Không]',(1.32,3.84))
    arrow((1.85,3.56),(1.85,3.39))
    ax.plot([7.2,7.2],[3.91,3.65],color='black',lw=1.2)
    arrow((7.2,3.65),(1.955,3.65))
    action(4.6,2.1,'Kiểm CHECK_OUT / ODO;\nchuyển COMPLETED',2.5)
    arrow((3.05,3.1),(3.35,2.1))
    action(9.55,2.1,'Đối chiếu phụ phí;\nPOST settle-deposit',2.1)
    arrow((5.85,2.1),(8.5,2.1))
    action(4.6,1.05,'Quyết toán / hoàn cọc\nqua Sandbox',2.5)
    arrow((9.55,1.81),(5.85,1.05))
    ax.add_patch(Circle((1.85,1.05),0.16,facecolor='white',edgecolor='black',lw=1.3))
    ax.add_patch(Circle((1.85,1.05),0.095,color='black'))
    arrow((3.35,1.05),(2.01,1.05))
    ax.text(9.55,10.3,'Tiền điều kiện:\nAPPROVED, xe Keyless.\nHình vẽ nhánh SUCCESS.\nFAILED / UNKNOWN:\nxem luồng lỗi, đối soát.',ha='center',va='center',fontsize=7.6,bbox=dict(boxstyle='square,pad=0.4',facecolor='white',edgecolor='black',linestyle='--'))
    ax.set_xlim(0.3,10.9);ax.set_ylim(0.25,14.3)
    fit_diagram(fig,ax)
    plt.savefig(os.path.join(OUT_DIR,'fig2_4_activity_keyless_settlement.png'),bbox_inches='tight',facecolor='white',dpi=300);plt.close()

def generate_fig2_5():
    fig,ax=plt.subplots(figsize=(6.8,8.9),dpi=300);ax.axis('off');fig.patch.set_facecolor('white')
    def state(x,y,title,body,w=2.3,h=1.05):
        ax.add_patch(FancyBboxPatch((x-w/2,y-h/2),w,h,boxstyle='round,pad=.03,rounding_size=.12',facecolor='white',edgecolor='black',lw=1.2,zorder=4))
        ax.plot([x-w/2,x+w/2],[y+h/2-.29]*2,color='black',lw=.9,zorder=5)
        ax.text(x,y+h/2-.15,title,ha='center',va='center',fontsize=9.3,fontweight='bold',zorder=6)
        t=ax.text(x,y-.13,body,ha='center',va='center',fontsize=8.3,zorder=6);t._fit_bounds=(w*.92,h-.33)
    def edge(points,text='',pos=None):
        if len(points)>2:ax.plot(*zip(*points[:-1]),color='black',lw=1.1,zorder=2)
        ax.annotate('',xy=points[-1],xytext=points[-2],arrowprops=dict(arrowstyle='->',lw=1.1,color='black'),zorder=3)
        if text:
            ax.text(*pos,text,ha='center',va='center',fontsize=8,bbox=dict(facecolor='white',edgecolor='none',pad=.2),zorder=6)
    def final(x,y):
        ax.add_patch(Circle((x,y),.12,facecolor='white',edgecolor='black',lw=1.1));ax.add_patch(Circle((x,y),.075,color='black'))
    ax.add_patch(Circle((4,13.0),.10,color='black'))
    state(4,11.2,'REQUESTED','Giữ lịch 15 phút\nPayment SUCCESS: giữ trạng thái,\nđặt lại hạn duyệt 15 phút',2.5,1.25)
    state(4,8.3,'APPROVED','Owner đã duyệt; đã thanh toán\nChờ nhận xe',2.5)
    state(4,5.4,'IN_PROGRESS','UNLOCK SUCCESS\nCHECK_IN đã chốt',2.5)
    state(4,2.1,'COMPLETED','CHECK_OUT đã chốt\nChờ owner quyết toán',2.5)
    state(1.35,8.3,'EXPIRED','Quá requestExpiresAt\nGiải phóng lịch / hoàn tiền')
    state(1.35,5.4,'REJECTED','Owner từ chối đơn đã trả tiền\nGiải phóng lịch / hoàn tiền')
    state(6.65,8.3,'CANCELLED','Giải phóng lịch / hoàn tiền\nChưa có phạt hủy')
    edge([(4,12.90),(4,11.825)],'createBooking\n[KYC, xe và giá hợp lệ]',(4,12.35))
    edge([(4,10.575),(4,8.825)],'approveBooking\n[owner KYC, paid, còn hạn]',(4,9.65))
    edge([(4,7.775),(4,5.925)],'UNLOCK SUCCESS\n[renter, CHECK_IN, hợp giờ]',(4,6.85))
    edge([(4,4.875),(4,2.625)],'completeBooking\n[renter, CHECK_OUT, ODO hợp lệ;\nkhông còn lệnh chưa rõ]',(4,3.7))
    edge([(2.75,11.2),(1.35,11.2),(1.35,8.825)],'Worker quét mỗi 30s\n[now >= requestExpiresAt]',(1.35,10.15))
    edge([(2.75,10.9),(2.60,10.9),(2.60,5.4),(2.50,5.4)],'rejectBooking\n[owner, paid]',(1.30,6.75))
    edge([(5.25,11.2),(6.65,11.2),(6.65,8.825)],'cancelBooking\n[renter hoặc owner*]',(6.65,10.15))
    edge([(5.25,8.3),(5.50,8.3)],'cancelBooking\n[hai bên]',(5.65,9.15))
    for x,y in [(1.35,8.3),(1.35,5.4),(6.65,8.3),(4,2.1)]:
        final(x,y-.95);edge([(x,y-.525),(x,y-.83)])
    ax.text(4,.35,'* Owner hủy REQUESTED cần payment SUCCESS.\nThanh toán / hoàn tiền và Keyless sử dụng Sandbox / Simulator.',ha='center',va='center',fontsize=8)
    ax.set_xlim(0,8);ax.set_ylim(.1,13.3);fit_diagram(fig,ax)
    plt.savefig(os.path.join(OUT_DIR,'fig2_5_state_machine_booking.png'),bbox_inches='tight',facecolor='white',dpi=300);plt.close()




# ==============================================================================
# 6. FIGURE 2.6: Sơ đồ Tuần tự (UML Sequence Diagram) Báo giá & Đặt xe nguyên tử
# ==============================================================================
def generate_fig2_6():
    fig,ax=plt.subplots(figsize=(6.8,8.7),dpi=300);ax.axis('off');fig.patch.set_facecolor('white')
    xs=[.8,2.4,4.0,5.6,7.2]
    names=[':Web Client',':Pricing\nService',':Bookings\nService',':PostgreSQL',':Payments\nService']
    for x,name in zip(xs,names):
        ax.add_patch(Rectangle((x-.69,12.45),1.38,.75,facecolor='white',edgecolor='black',lw=1.1,zorder=4))
        ax.text(x,12.82,name,ha='center',va='center',fontsize=8.5,fontweight='bold',zorder=5)
        ax.plot([x,x],[.8,12.45],color='black',lw=.9,ls='--',zorder=1)
    msgs=[(0,1,'POST /pricing/quote',False),
          (1,3,'Đọc Vehicle / lịch',False),(3,1,'Dữ liệu xe / lịch',True),
          (1,0,'HTTP 200 + QuoteDto',True),
          (0,2,'POST /bookings\n+ Idempotency-Key',False),
          (2,1,'Tính lại quote',False),(1,2,'QuoteDto',True),
          (2,3,'Tx: UPDATE xe; INSERT booking,\nsnapshot, calendar, key',False),
          (3,2,'COMMIT: REQUESTED',True),
          (2,0,'HTTP 201 + BookingDto',True),
          (0,4,'POST /payments/create-intent\n(FULL_PAYMENT, request riêng)',False),
          (4,3,'INSERT Payment PENDING',False),(3,4,'Payment + ref',True),
          (4,0,'HTTP 201 + PaymentResponseDto',True)]
    for n,(a,b,text,ret) in enumerate(msgs,1):
        y=12.03-(n-1)*.74
        ax.annotate('',xy=(xs[b],y),xytext=(xs[a],y),arrowprops=dict(arrowstyle='->' if ret else '-|>',ls='--' if ret else '-',color='black',lw=1.0),zorder=3)
        ax.text((xs[a]+xs[b])/2,y+.12,f'{n}. '+text,ha='center',va='bottom',fontsize=8.3,fontstyle='italic' if ret else 'normal',bbox=dict(facecolor='white',edgecolor='none',pad=.2),zorder=5)
    ax.text(4,.40,'Web hiện VietQR, hạn thanh toán 15 phút.\nControllers được lược bỏ; xung đột GiST → rollback / HTTP 409.',ha='center',va='center',fontsize=8)
    ax.set_xlim(0,8);ax.set_ylim(.05,13.45);fit_diagram(fig,ax)
    plt.savefig(os.path.join(OUT_DIR,'fig2_6_sequence_booking.png'),bbox_inches='tight',facecolor='white',dpi=300);plt.close()



def generate_fig2_7():
    fig,ax=plt.subplots(figsize=(7,9.3),dpi=300);ax.axis('off');fig.patch.set_facecolor('white');boxes={}
    def box(name,x,y,fields):
        w=2.6;h=.55+.30*len(fields)+.15;bottom=y-h
        boxes[name]=(x-w/2,x+w/2,y,bottom,x,(y+bottom)/2)
        ax.add_patch(Rectangle((x-w/2,bottom),w,h,facecolor='white',edgecolor='black',lw=1.1,zorder=4))
        ax.plot([x-w/2,x+w/2],[y-.55]*2,color='black',lw=.9,zorder=5)
        ax.text(x,y-.27,name,ha='center',va='center',fontsize=9.5,fontweight='bold',zorder=6)
        for j,f in enumerate(fields):
            t=ax.text(x-w/2+.10,y-.76-j*.30,f,ha='left',va='center',fontsize=8.5,zorder=6);t._fit_bounds=(w-.22,.27)
    data=[('User',1.6,14.2,['id: UUID','name: String','isAdmin: Boolean']),
          ('Vehicle',4.7,14.2,['id / ownerId: UUID','pricePerDayVnd: BigInt','status: VehicleStatus']),
          ('Booking',7.8,14.2,['id / renterId / ownerId: UUID','status: BookingStatus','requestExpiresAt: DateTime']),
          ('DriverLicense',1.6,10.7,['userId: UUID [unique]','licenseNumber: String','status: KycStatus']),
          ('VehicleCalendar',4.7,10.7,['vehicleId / bookingId?: UUID','startAt / endAt: DateTime','releasedAt: DateTime?']),
          ('PricingSnapshot',7.8,10.7,['bookingId: UUID [unique]','subtotalVnd: BigInt','serviceFeeVnd: BigInt','depositVnd / totalVnd: BigInt']),
          ('Review',1.6,7.2,['bookingId / authorId: UUID','score: Int (1..5)','comment: String']),
          ('VehiclePhoto',4.7,7.2,['vehicleId / mediaId: UUID','position: Int','PK: vehicleId + mediaId']),
          ('Payment',7.8,7.2,['bookingId: UUID','amountVnd: BigInt','paymentType: PaymentType','status: PaymentStatus']),
          ('Inspection',1.6,3.7,['bookingId: UUID','type: InspectionType','finalizedAt: DateTime?']),
          ('InspectionPhoto',4.7,3.7,['inspectionId / mediaId: UUID','angle: InspectionAngle','PK: inspectionId + angle']),
          ('KeylessOperation',7.8,3.7,['bookingId: UUID','action: KeylessAction','status: KeylessOperationStatus'])]
    for row in data:box(*row)
    def route(points,label,pos):
        ax.plot(*zip(*points),color='black',lw=1.0,zorder=2)
        ax.text(*pos,label,ha='center',va='center',fontsize=7.8,bbox=dict(facecolor='white',edgecolor='none',pad=.1),zorder=3)
    def bottom(name):b=boxes[name];return (b[4],b[3])
    def top(name):b=boxes[name];return (b[4],b[2])
    route([(2.9,13.3),(3.4,13.3)],'1\n0..*',(3.15,13.65))
    route([(6.0,13.3),(6.5,13.3)],'1\n0..*',(6.25,13.65))
    route([(1.6,14.2),(1.6,15.0),(7.8,15.0),(7.8,14.2)],'User 1 / Booking 0..* (renter, owner)',(4.7,15.18))
    route([bottom('User'),top('DriverLicense')],'1 / 0..1',(1.6,11.7))
    route([bottom('Vehicle'),top('VehicleCalendar')],'1 / 0..*',(4.7,11.7))
    route([bottom('Booking'),top('PricingSnapshot')],'1 / 0..1',(7.8,11.7))
    route([(3.4,12.7),(3.13,12.45),(3.13,6.4),(3.4,6.4)],'Vehicle 1 / Photo 0..*',(3.10,8.55))
    route([(6.5,13.1),(6.18,13.1),(6.18,8.0),(1.6,8.0),(1.6,7.2)],'Booking 1 / Review 0..2',(3.9,8.15))
    route([(6.5,12.85),(6.36,12.85),(6.36,4.45),(1.6,4.45),(1.6,3.7)],'Booking 1 / Inspection 0..2',(3.9,4.61))
    route([(9.1,13.1),(9.35,12.85),(9.35,6.15),(9.1,6.15)],'1 / 0..*',(9.30,8.2))
    route([(9.1,12.95),(9.49,12.7),(9.49,2.85),(9.1,2.85)],'1 / 0..*',(9.40,4.6))
    route([(2.9,2.8),(3.4,2.8)],'1\n0..4',(3.15,3.14))
    ax.text(4.7,.85,'Thuộc tính rút gọn; UUID là kiểu dữ liệu SQL.\nNghiệp vụ thuộc NestJS service, không phải method của Prisma model.\nCác liên kết từ Booking đến Payment / Keyless được rút gọn bằng đường biên phải.',ha='center',va='center',fontsize=8)
    ax.set_xlim(0,9.75);ax.set_ylim(.3,15.5);fit_diagram(fig,ax)
    plt.savefig(os.path.join(OUT_DIR,'fig2_7_class_diagram_detailed.png'),bbox_inches='tight',facecolor='white',dpi=300);plt.close()




if __name__ == "__main__":
    generate_fig2_1()
    generate_fig2_2()
    generate_fig2_3()
    generate_fig2_4()
    generate_fig2_5()
    generate_fig2_6()
    generate_fig2_7()
    print("ALL 7 STANDARD UML DIAGRAMS GENERATED SUCCESSFULLY!")
