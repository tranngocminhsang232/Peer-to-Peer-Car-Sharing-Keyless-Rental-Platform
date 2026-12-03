import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle, Ellipse, Rectangle, Polygon

# Ensure output directory exists
OUT_DIR = r"c:\Users\ADMIN\Documents\CNPM\.document-review\standard_uml"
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
    ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=6)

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
    fig, ax = plt.subplots(figsize=(12.2, 9.8), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    boundary = Rectangle((2.5, 0.4), 6.8, 8.8, fill=False, edgecolor='black', linewidth=1.8, linestyle='-', zorder=2)
    ax.add_patch(boundary)
    ax.text(2.65, 8.95, "HỆ THỐNG NỀN TẢNG CHO THUÊ XE CARSHARE", fontsize=11, fontweight='bold', color='black', zorder=10)

    # Human Actors
    draw_actor(ax, 1.1, 7.8, "Khách vãng lai\n(Guest)", scale=0.85)
    draw_actor(ax, 1.1, 4.6, "Khách thuê xe\n(Renter)", scale=0.85)
    draw_actor(ax, 1.1, 1.4, "Chủ sở hữu xe\n(Owner)", scale=0.85)
    draw_actor(ax, 10.8, 7.8, "Quản trị viên\n(Admin)", scale=0.85)

    # External Systems - Perfectly aligned with UC06 and UC08!
    box_vietqr = Rectangle((9.8, 3.4), 2.1, 0.9, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_vietqr)
    ax.text(10.85, 4.02, "<<Hệ thống ngoài>>", ha='center', va='center', fontsize=7.2, fontstyle='italic', color='black', zorder=10)
    ax.text(10.85, 3.70, "Cổng VietQR Gateway", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    box_keyless = Rectangle((9.8, 1.65), 2.1, 0.9, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_keyless)
    ax.text(10.85, 2.27, "<<Thiết bị IoT>>", ha='center', va='center', fontsize=7.2, fontstyle='italic', color='black', zorder=10)
    ax.text(10.85, 1.95, "Keyless Simulator", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    # Left Column: x = 4.1, width = 2.7, height = 0.54
    ucs_left = [
        ("UC01", 4.1, 8.4, 2.7, 0.54, "UC01: Đăng ký / Đăng nhập (Auth)"),
        ("UC02", 4.1, 7.5, 2.7, 0.54, "UC02: Xác thực KYC bằng lái GPLX"),
        ("UC03", 4.1, 6.6, 2.7, 0.54, "UC03: Tìm kiếm & Xem chi tiết xe"),
        ("UC04", 4.1, 5.7, 2.7, 0.54, "UC04: Xem báo giá (Pricing Quote)"),
        ("UC05", 4.1, 4.8, 2.7, 0.54, "UC05: Tạo đơn đặt xe giữ chỗ nguyên tử"),
        ("UC06", 4.1, 3.85, 2.7, 0.54, "UC06: Thanh toán cọc qua VietQR"),
        ("UC07", 4.1, 2.95, 2.7, 0.54, "UC07: Kiểm tra nhận xe (Check-in Checklist)"),
        ("UC08", 4.1, 2.1, 2.7, 0.54, "UC08: Điều khiển khóa ảo (Keyless UNLOCK)"),
        ("UC09", 4.1, 1.2, 2.7, 0.54, "UC09: Kiểm tra trả xe (Check-out Checklist)")
    ]

    # Right Column: Engineered with dedicated open horizontal corridors at y=3.85 and y=2.1!
    ucs_right = [
        ("UC10", 7.7, 8.4, 2.8, 0.54, "UC10: Kiểm duyệt hồ sơ KYC"),
        ("UC11", 7.7, 7.5, 2.8, 0.54, "UC11: Giám sát vận hành & Tranh chấp"),
        ("UC12", 7.7, 6.5, 2.8, 0.54, "UC12: Đăng ký xe mới & Quản lý album ảnh"),
        ("UC13", 7.7, 5.6, 2.8, 0.54, "UC13: Thiết lập đơn giá & Chặn lịch bận"),
        ("UC14", 7.7, 4.7, 2.8, 0.54, "UC14: Phê duyệt / Từ chối đơn đặt xe"),
        # Open corridor at y = 3.85 (VietQR arrow goes straight across!)
        ("UC15", 7.7, 3.0, 2.8, 0.54, "UC15: Quyết toán tiền cọc (Settlement)"),
        # Open corridor at y = 2.1 (Keyless arrow goes straight across!)
        ("UC16", 7.7, 1.2, 2.8, 0.54, "UC16: Đánh giá chất lượng hai chiều")
    ]

    for code, x, y, w, h, text in ucs_left + ucs_right:
        draw_usecase(ax, x, y, w, h, text, fontsize=7.2)

    # Guest Associations
    draw_solid_line(ax, 1.4, 8.0, 2.75, 8.4)  # to UC01
    draw_solid_line(ax, 1.4, 7.8, 2.75, 7.5)  # to UC02
    draw_solid_line(ax, 1.4, 7.6, 2.75, 6.6)  # to UC03

    # Renter Associations
    draw_solid_line(ax, 1.4, 5.1, 2.75, 6.6)  # to UC03
    draw_solid_line(ax, 1.4, 4.9, 2.75, 5.7)  # to UC04
    draw_solid_line(ax, 1.4, 4.7, 2.75, 4.8)  # to UC05
    draw_solid_line(ax, 1.4, 4.5, 2.75, 3.85) # to UC06
    draw_solid_line(ax, 1.4, 4.3, 2.75, 2.95) # to UC07
    draw_solid_line(ax, 1.4, 4.1, 2.75, 2.1)  # to UC08
    draw_solid_line(ax, 1.4, 3.9, 2.75, 1.2)  # to UC09
    
    # Renter to UC16 (reviews) - routes cleanly
    ax.plot([1.4, 2.0, 2.0, 6.3], [4.4, 4.4, 1.2, 1.2], color='black', linewidth=1.1, zorder=3)

    # Owner connects to UC12, UC13, UC14, UC15, UC16 via central corridor (x = 5.9)
    ax.plot([1.4, 1.8, 5.9, 5.9, 6.3], [1.4, 0.65, 0.65, 6.5, 6.5], color='black', linewidth=1.1, zorder=3)
    ax.plot([5.9, 6.3], [5.6, 5.6], color='black', linewidth=1.1, zorder=3) # to UC13
    ax.plot([5.9, 6.3], [4.7, 4.7], color='black', linewidth=1.1, zorder=3) # to UC14
    ax.plot([5.9, 6.3], [3.0, 3.0], color='black', linewidth=1.1, zorder=3) # to UC15
    ax.plot([5.9, 6.3], [1.2, 1.2], color='black', linewidth=1.1, zorder=3) # to UC16

    # Admin Associations
    draw_solid_line(ax, 10.5, 8.0, 9.1, 8.4)  # to UC10
    draw_solid_line(ax, 10.5, 7.8, 9.1, 7.5)  # to UC11

    # External System Dashed Arrows (STRAIGHT HORIZONTAL LINES THROUGH CLEAR CORRIDORS!)
    draw_dashed_arrow(ax, 5.45, 3.85, 9.8, 3.85, label="<<hỗ trợ thanh toán>>", label_pos=0.5, label_offset=0.15)
    draw_dashed_arrow(ax, 5.45, 2.1, 9.8, 2.1, label="<<gửi lệnh IoT>>", label_pos=0.5, label_offset=0.15)

    ax.set_xlim(0.1, 12.2)
    ax.set_ylim(0.2, 9.6)
    out_path = os.path.join(OUT_DIR, "fig2_1_usecase_general.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.1: {out_path}")


# ==============================================================================
# 2. FIGURE 2.2: Sơ đồ Use Case phân rã phân hệ Đặt xe & Bàn giao Keyless
# ==============================================================================
def generate_fig2_2():
    fig, ax = plt.subplots(figsize=(12.2, 9.8), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    boundary = Rectangle((2.3, 0.4), 6.7, 8.8, fill=False, edgecolor='black', linewidth=1.8, zorder=2)
    ax.add_patch(boundary)
    ax.text(2.45, 8.95, "PHÂN HỆ ĐẶT XE, THANH TOÁN VÀ BÀN GIAO TỰ PHỤC VỤ (KEYLESS)", fontsize=10.5, fontweight='bold', color='black', zorder=10)

    # Human Actors
    draw_actor(ax, 1.1, 4.8, "Khách thuê\n(Renter)", scale=0.9)
    draw_actor(ax, 10.6, 3.7, "Chủ xe\n(Owner)", scale=0.9)

    # External Systems (Properly spaced outside boundary)
    box_vietqr = Rectangle((9.4, 5.2), 2.4, 0.88, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_vietqr)
    ax.text(10.6, 5.76, "<<Hệ thống ngoài>>", ha='center', va='center', fontsize=7.2, fontstyle='italic', color='black', zorder=10)
    ax.text(10.6, 5.46, "Cổng VietQR Gateway", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    box_keyless = Rectangle((9.4, 1.45), 2.4, 0.88, facecolor='white', edgecolor='black', linewidth=1.4, zorder=4)
    ax.add_patch(box_keyless)
    ax.text(10.6, 2.01, "<<Thiết bị IoT>>", ha='center', va='center', fontsize=7.2, fontstyle='italic', color='black', zorder=10)
    ax.text(10.6, 1.71, "Keyless Simulator", ha='center', va='center', fontsize=8, fontweight='bold', color='black', zorder=10)

    # --- ROW 1 (y = 8.1): Pricing Quote & Voucher ---
    draw_usecase(ax, 3.75, 8.1, 2.5, 0.58, "UC04: Xem báo giá\n(Pricing Quote)", fontsize=7.5)
    draw_usecase(ax, 7.35, 8.1, 2.5, 0.58, "Áp dụng mã ưu đãi\n(Promotion Voucher)", fontsize=7.5)
    draw_dashed_arrow(ax, 6.1, 8.1, 5.0, 8.1, label="<<extend>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 2 (y = 6.9): Create Booking & GiST Lock ---
    draw_usecase(ax, 3.75, 6.9, 2.5, 0.58, "UC05: Tạo đơn đặt xe\n(Create Booking)", fontsize=7.5)
    draw_usecase(ax, 7.35, 6.9, 2.5, 0.58, "Khóa dải lịch nguyên tử\n(GiST Exclusion Lock)", fontsize=7.5)
    draw_dashed_arrow(ax, 5.0, 6.9, 6.1, 6.9, label="<<include>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 3 (y = 5.6): Payment & Direct VietQR Call ---
    draw_usecase(ax, 3.75, 5.6, 2.5, 0.58, "UC06: Thanh toán cọc giữ chỗ\n(VietQR Escrow)", fontsize=7.5)
    draw_dashed_arrow(ax, 5.0, 5.6, 9.4, 5.6, label="<<sinh mã VietQR>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 4 (y = 4.4): Owner Approval & Auto Refund ---
    draw_usecase(ax, 7.35, 4.4, 2.5, 0.58, "UC14: Phê duyệt / Từ chối đơn\n(Approve / Reject)", fontsize=7.5)
    draw_usecase(ax, 3.75, 4.4, 2.5, 0.58, "Hủy đơn & Hoàn cọc tự động\n(Auto Refund)", fontsize=7.5)
    draw_dashed_arrow(ax, 6.1, 4.4, 5.0, 4.4, label="<<extend>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 5 (y = 3.2): Check-in & S3 Photo Upload ---
    draw_usecase(ax, 3.75, 3.2, 2.5, 0.58, "UC07: Lập biên bản nhận xe\n(Check-in Checklist)", fontsize=7.5)
    draw_usecase(ax, 7.35, 3.2, 2.5, 0.58, "Tải 4 ảnh góc xe & ODO\n(Upload S3 Object)", fontsize=7.5)
    draw_dashed_arrow(ax, 5.0, 3.2, 6.1, 3.2, label="<<include>>", label_pos=0.5, label_offset=0.14)

    # --- ROW 6 (y = 2.0): Keyless Unlock & Lock ---
    draw_usecase(ax, 3.75, 2.0, 2.5, 0.58, "UC08: Mở khóa xe ảo\n(Keyless UNLOCK)", fontsize=7.5)
    draw_usecase(ax, 7.35, 2.0, 2.5, 0.58, "UC09: Khóa xe ảo\n(Keyless LOCK)", fontsize=7.5)
    draw_dashed_arrow(ax, 8.6, 2.0, 9.4, 1.9, label="<<gửi lệnh IoT>>", label_pos=0.5, label_offset=0.14)
    draw_dashed_arrow(ax, 5.0, 2.0, 6.1, 2.0, label="", label_pos=0.5)

    # --- ROW 7 (y = 0.95): Check-out & Settlement ---
    draw_usecase(ax, 3.75, 0.95, 2.5, 0.58, "UC10: Biên bản trả xe Check-out\n(Check-out Finalize)", fontsize=7.5)
    draw_usecase(ax, 7.35, 0.95, 2.5, 0.58, "UC15: Quyết toán cấn trừ cọc\n(Deposit Settlement)", fontsize=7.5)

    # Renter Associations
    draw_solid_line(ax, 1.4, 5.3, 2.5, 8.1)  # to UC04
    draw_solid_line(ax, 1.4, 5.1, 2.5, 6.9)  # to UC05
    draw_solid_line(ax, 1.4, 4.9, 2.5, 5.6)  # to UC06
    draw_solid_line(ax, 1.4, 4.7, 2.5, 3.2)  # to UC07
    draw_solid_line(ax, 1.4, 4.5, 2.5, 2.0)  # to UC08
    draw_solid_line(ax, 1.4, 4.3, 2.5, 0.95) # to UC10

    # Owner Associations
    draw_solid_line(ax, 10.3, 3.9, 8.6, 4.4)  # to UC14
    draw_solid_line(ax, 10.3, 3.6, 8.6, 2.0)  # to UC09
    draw_solid_line(ax, 10.3, 3.3, 8.6, 0.95) # to UC15

    ax.set_xlim(0.1, 12.2)
    ax.set_ylim(0.2, 9.6)
    out_path = os.path.join(OUT_DIR, "fig2_2_usecase_booking.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.2: {out_path}")


# ==============================================================================
# 3. FIGURE 2.3: Sơ đồ Hoạt động (UML Activity Diagram) Báo giá & Khóa lịch GiST
# ==============================================================================
def generate_fig2_3():
    fig, ax = plt.subplots(figsize=(10.5, 9.5), dpi=300)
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

    ax.text(2.1, 8.75, "Khách thuê xe (Renter / Web Client)", ha='center', va='center', fontsize=9.2, fontweight='bold')
    ax.text(5.4, 8.75, "Hệ thống Backend (NestJS API)", ha='center', va='center', fontsize=9.2, fontweight='bold')
    ax.text(8.7, 8.75, "Cơ sở dữ liệu (PostgreSQL)", ha='center', va='center', fontsize=9.2, fontweight='bold')

    def draw_action(ax, x, y, w, h, text, fontsize=7.5):
        box = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.08,rounding_size=0.15",
                             facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(box)
        ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=5)

    def draw_decision(ax, x, y, w, h, text="", fontsize=7):
        pts = [[x, y + h/2], [x + w/2, y], [x, y - h/2], [x - w/2, y]]
        poly = Polygon(pts, closed=True, facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(poly)
        if text:
            ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', zorder=5)

    init = Circle((2.1, 8.1), 0.14, facecolor='black', edgecolor='black', zorder=5)
    ax.add_patch(init)

    draw_action(ax, 2.1, 7.3, 2.6, 0.55, "Chọn xe, địa điểm và\nkhung giờ [startAt, endAt]")
    ax.annotate("", xy=(2.1, 7.6), xytext=(2.1, 7.95), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 6.3, 2.6, 0.55, "Gửi POST /api/v1/pricing/quote\n(Kèm mã Voucher nếu có)")
    ax.annotate("", xy=(2.1, 6.6), xytext=(2.1, 7.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 6.3, 2.8, 0.55, "PricingService kiểm tra cấu hình,\ntính ngày thuê & phụ phí")
    ax.annotate("", xy=(4.0, 6.3), xytext=(3.4, 6.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 6.3, 2.6, 0.55, "Truy vấn VehiclePrice, VehicleBlockedDate\nvà Booking active")
    ax.annotate("", xy=(7.4, 6.3), xytext=(6.8, 6.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 5.3, 2.8, 0.55, "Đóng gói QuoteResponseDTO\n(Đơn giá, cọc 5tr, phí DV 10%)")
    ax.annotate("", xy=(6.8, 5.3), xytext=(8.7, 6.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2, linestyle='dashed'))

    draw_action(ax, 2.1, 5.3, 2.6, 0.55, "Hiển thị tóm tắt chi phí & tiền cọc;\nNhấn 'Xác nhận đặt xe'")
    ax.annotate("", xy=(3.4, 5.3), xytext=(4.0, 5.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 4.3, 2.6, 0.55, "Sinh Idempotency-Key;\nGửi POST /api/v1/bookings")
    ax.annotate("", xy=(2.1, 4.6), xytext=(2.1, 5.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 5.4, 4.3, 2.8, 0.55, "Mở Transaction CSDL;\nKiểm tra KYC & Idempotency")
    ax.annotate("", xy=(4.0, 4.3), xytext=(3.4, 4.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 4.3, 2.6, 0.55, "SELECT FOR UPDATE xe;\nKhóa độc quyền hàng Vehicle")
    ax.annotate("", xy=(7.4, 4.3), xytext=(6.8, 4.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_decision(ax, 8.7, 3.2, 1.4, 0.7, "Xung đột\nGiST?")
    ax.annotate("", xy=(8.7, 3.55), xytext=(8.7, 4.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 8.7, 2.1, 2.5, 0.55, "Rollback Transaction;\nBáo lỗi 409 Conflict")
    ax.annotate("", xy=(8.7, 2.4), xytext=(8.7, 2.85), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(8.8, 2.95, "[Có xung đột]", fontsize=7, color='black',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    draw_action(ax, 5.4, 3.2, 2.8, 0.6, "COMMIT: Lưu Booking (REQUESTED),\nPricingSnapshot, VehicleCalendar")
    ax.annotate("", xy=(6.8, 3.2), xytext=(8.0, 3.2), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(7.4, 3.35, "[Trống lịch]", fontsize=7, color='black',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    draw_action(ax, 5.4, 2.1, 2.8, 0.55, "Sinh mã VietQR chuyển khoản cọc;\nTrả 201 Created kèm QR Payload")
    ax.annotate("", xy=(5.4, 2.4), xytext=(5.4, 2.9), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 2.1, 2.1, 2.6, 0.55, "Hiển thị mã QR thanh toán cọc;\nThời gian chờ duyệt: 24h")
    ax.annotate("", xy=(3.4, 2.1), xytext=(4.0, 2.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    circle_out = Circle((2.1, 1.1), 0.16, facecolor='white', edgecolor='black', linewidth=1.2, zorder=5)
    circle_in = Circle((2.1, 1.1), 0.10, facecolor='black', edgecolor='black', zorder=6)
    ax.add_patch(circle_out)
    ax.add_patch(circle_in)
    ax.annotate("", xy=(2.1, 1.3), xytext=(2.1, 1.8), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    ax.annotate("", xy=(3.4, 1.1), xytext=(8.7, 1.8),
                arrowprops=dict(arrowstyle="->", color="black", lw=1.1, linestyle='dashed'))
    ax.text(6.0, 1.3, "Trả lỗi 409: Xe đã được đặt trong khung giờ", fontsize=7.5, fontstyle='italic',
            bbox=dict(boxstyle='square,pad=0.15', facecolor='white', edgecolor='none'), zorder=6)

    ax.set_xlim(0.3, 10.5)
    ax.set_ylim(0.2, 9.4)
    out_path = os.path.join(OUT_DIR, "fig2_3_activity_pricing_calendar.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.3: {out_path}")


# ==============================================================================
# 4. FIGURE 2.4: Sơ đồ Hoạt động (Activity Diagram) Bàn giao Keyless & Quyết toán
# ==============================================================================
def generate_fig2_4():
    fig, ax = plt.subplots(figsize=(11, 9.5), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    ax.plot([0.5, 10.7], [9.1, 9.1], color='black', linewidth=1.5)
    ax.plot([0.5, 10.7], [8.5, 8.5], color='black', linewidth=1.5)
    ax.plot([0.5, 0.5], [0.4, 9.1], color='black', linewidth=1.5)
    ax.plot([3.2, 3.2], [0.4, 9.1], color='black', linewidth=1.2)
    ax.plot([6.0, 6.0], [0.4, 9.1], color='black', linewidth=1.2)
    ax.plot([8.4, 8.4], [0.4, 9.1], color='black', linewidth=1.2)
    ax.plot([10.7, 10.7], [0.4, 9.1], color='black', linewidth=1.5)
    ax.plot([0.5, 10.7], [0.4, 0.4], color='black', linewidth=1.5)

    ax.text(1.85, 8.75, "Khách thuê (Renter)", ha='center', va='center', fontsize=9, fontweight='bold')
    ax.text(4.6, 8.75, "Hệ thống Backend & S3", ha='center', va='center', fontsize=9, fontweight='bold')
    ax.text(7.2, 8.75, "Keyless Simulator (IoT)", ha='center', va='center', fontsize=9, fontweight='bold')
    ax.text(9.55, 8.75, "Chủ xe (Owner)", ha='center', va='center', fontsize=9, fontweight='bold')

    def draw_action(ax, x, y, w, h, text, fontsize=7.2):
        box = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.06,rounding_size=0.12",
                             facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(box)
        ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', multialignment='center', zorder=5)

    def draw_decision(ax, x, y, w, h, text="", fontsize=7):
        pts = [[x, y + h/2], [x + w/2, y], [x, y - h/2], [x - w/2, y]]
        poly = Polygon(pts, closed=True, facecolor='white', edgecolor='black', linewidth=1.2, zorder=4)
        ax.add_patch(poly)
        if text:
            ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, color='black', zorder=5)

    init = Circle((1.85, 8.1), 0.13, facecolor='black', edgecolor='black', zorder=5)
    ax.add_patch(init)

    draw_action(ax, 1.85, 7.3, 2.4, 0.55, "Đến vị trí đỗ xe;\nChụp 4 ảnh góc xe & ghi ODO")
    ax.annotate("", xy=(1.85, 7.6), xytext=(1.85, 7.95), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 4.6, 7.3, 2.5, 0.55, "Tải ảnh lên S3 Private;\nLập biên bản Check-in BEFORE")
    ax.annotate("", xy=(3.35, 7.3), xytext=(3.05, 7.3), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_decision(ax, 4.6, 6.2, 1.3, 0.65, "Đủ 4 ảnh\n& ODO?")
    ax.annotate("", xy=(4.6, 6.55), xytext=(4.6, 7.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 1.85, 6.2, 2.4, 0.55, "Nhắc nhở chụp bổ sung ảnh")
    ax.annotate("", xy=(3.05, 6.2), xytext=(3.95, 6.2), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(3.5, 6.35, "[Chưa đủ]", fontsize=6.8, color='black')

    draw_action(ax, 1.85, 5.1, 2.4, 0.55, "Nhấn 'Mở khóa xe (UNLOCK)'\nqua giao diện Web")
    ax.annotate("", xy=(1.85, 5.4), xytext=(4.6, 5.85), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(3.1, 5.5, "[Hợp lệ: Finalized]", fontsize=6.8, color='black')

    draw_action(ax, 4.6, 5.1, 2.5, 0.55, "Sinh token thao tác;\nGửi POST /keyless/unlock")
    ax.annotate("", xy=(3.35, 5.1), xytext=(3.05, 5.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 7.2, 5.1, 2.1, 0.55, "Bộ mô phỏng mở chốt cửa;\nTrả HTTP 200 SUCCESS")
    ax.annotate("", xy=(6.15, 5.1), xytext=(5.85, 5.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 4.6, 4.1, 2.5, 0.55, "Cập nhật Booking='IN_PROGRESS';\nBắt đầu tính giờ chuyến đi")
    ax.annotate("", xy=(4.6, 4.4), xytext=(7.2, 4.8), arrowprops=dict(arrowstyle="->", color="black", lw=1.2, linestyle='dashed'))

    draw_action(ax, 1.85, 4.1, 2.4, 0.55, "Lấy chìa khóa trong hộc;\nThực hiện chuyến đi tự lái")
    ax.annotate("", xy=(3.05, 4.1), xytext=(3.35, 4.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 1.85, 3.0, 2.4, 0.55, "Trả xe về bãi; Trả chìa vào hộc;\nChụp 4 ảnh trả xe AFTER & ODO")
    ax.annotate("", xy=(1.85, 3.3), xytext=(1.85, 3.8), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 1.85, 2.0, 2.4, 0.55, "Nhấn 'Khóa xe (LOCK)'\nChốt biên bản Check-out")
    ax.annotate("", xy=(1.85, 2.3), xytext=(1.85, 2.7), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 7.2, 2.0, 2.1, 0.55, "Mô phỏng khóa chốt cửa;\nGhi nhận lệnh LOCK thành công")
    ax.annotate("", xy=(6.15, 2.0), xytext=(3.05, 2.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 9.55, 2.0, 2.1, 0.55, "Chủ xe đối chiếu ODO,\nnhiên liệu & ngoại quan")
    ax.annotate("", xy=(8.5, 2.0), xytext=(8.25, 2.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    draw_action(ax, 4.6, 1.1, 2.6, 0.55, "Quyết toán hoàn cọc thừa;\nChuyển Booking='COMPLETED'")
    ax.annotate("", xy=(5.9, 1.1), xytext=(9.55, 1.7), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))

    circle_out = Circle((1.85, 1.1), 0.16, facecolor='white', edgecolor='black', linewidth=1.2, zorder=5)
    circle_in = Circle((1.85, 1.1), 0.10, facecolor='black', edgecolor='black', zorder=6)
    ax.add_patch(circle_out)
    ax.add_patch(circle_in)
    ax.annotate("", xy=(2.05, 1.1), xytext=(3.3, 1.1), arrowprops=dict(arrowstyle="->", color="black", lw=1.2))
    ax.text(2.6, 0.85, "Hoàn tất chuyến", fontsize=7.5, fontweight='bold', ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    ax.set_xlim(0.3, 10.9)
    ax.set_ylim(0.2, 9.4)
    out_path = os.path.join(OUT_DIR, "fig2_4_activity_keyless_settlement.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.4: {out_path}")


# ==============================================================================
# 5. FIGURE 2.5: Sơ đồ Máy trạng thái (UML State Machine Diagram) Vòng đời Booking
# ==============================================================================
def generate_fig2_5():
    fig, ax = plt.subplots(figsize=(11.5, 7.8), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    def draw_state(ax, x, y, w, h, state_name, subtext=""):
        box = FancyBboxPatch((x - w/2, y - h/2), w, h, boxstyle="round,pad=0.08,rounding_size=0.2",
                             facecolor='white', edgecolor='black', linewidth=1.5, zorder=4)
        ax.add_patch(box)
        if subtext:
            ax.plot([x - w/2, x + w/2], [y + h/2 - 0.28, y + h/2 - 0.28], color='black', linewidth=1.0, zorder=5)
            ax.text(x, y + h/2 - 0.15, state_name, ha='center', va='center', fontsize=9, fontweight='bold', zorder=5)
            ax.text(x, y - 0.08, subtext, ha='center', va='center', fontsize=7.2, fontstyle='italic', zorder=5)
        else:
            ax.text(x, y, state_name, ha='center', va='center', fontsize=9.5, fontweight='bold', zorder=5)

    def draw_final(ax, x, y):
        c_out = Circle((x, y), 0.18, facecolor='white', edgecolor='black', linewidth=1.3, zorder=5)
        c_in = Circle((x, y), 0.11, facecolor='black', edgecolor='black', zorder=6)
        ax.add_patch(c_out)
        ax.add_patch(c_in)

    init = Circle((0.8, 4.5), 0.15, facecolor='black', edgecolor='black', zorder=5)
    ax.add_patch(init)

    draw_state(ax, 2.8, 4.5, 2.1, 0.9, "REQUESTED", "Giữ lịch trên DB\nChờ cọc / Duyệt")
    draw_state(ax, 6.0, 4.5, 2.1, 0.9, "APPROVED", "Đã duyệt & Đã cọc\nSẵn sàng nhận xe")
    draw_state(ax, 9.2, 4.5, 2.1, 0.9, "IN_PROGRESS", "Đã chốt Check-in\nĐang lưu thông")
    draw_state(ax, 9.2, 1.8, 2.1, 0.8, "COMPLETED", "Đã chốt Check-out\nQuyết toán cọc")

    draw_state(ax, 2.8, 7.0, 2.0, 0.75, "EXPIRED", "Hết hạn 24h\nGiải phóng lịch")
    draw_state(ax, 6.0, 7.0, 2.0, 0.75, "REJECTED", "Chủ xe từ chối\nHoàn tiền cọc")
    draw_state(ax, 6.0, 1.8, 2.0, 0.75, "CANCELLED", "Hủy theo chính sách\nCấn trừ phạt hủy")

    draw_final(ax, 0.8, 7.0)
    draw_final(ax, 8.8, 7.0)
    draw_final(ax, 3.5, 1.8)
    draw_final(ax, 10.9, 1.8)

    # Initial transition
    ax.annotate("", xy=(1.75, 4.5), xytext=(0.95, 4.5), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(1.35, 4.85, "createBooking()\n[validKYC]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    # REQUESTED -> APPROVED
    ax.annotate("", xy=(4.95, 4.5), xytext=(3.85, 4.5), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(4.4, 4.88, "approveBooking()\n[isOwner && paid]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    # APPROVED -> IN_PROGRESS
    ax.annotate("", xy=(8.15, 4.5), xytext=(7.05, 4.5), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(7.6, 4.88, "keylessUnlock()\n[finalizedCheckin]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    # IN_PROGRESS -> COMPLETED
    ax.annotate("", xy=(9.2, 2.2), xytext=(9.2, 4.05), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(10.35, 3.1, "settlement()\n[finalizedCheckout\n&& ownerApproved]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    # COMPLETED -> Final
    ax.annotate("", xy=(10.7, 1.8), xytext=(10.25, 1.8), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))

    # REQUESTED -> EXPIRED
    ax.annotate("", xy=(2.8, 6.6), xytext=(2.8, 4.95), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(1.9, 5.8, "timeout24h()\n[now > expiresAt]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)
    ax.annotate("", xy=(1.0, 7.0), xytext=(1.8, 7.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))

    # REQUESTED -> REJECTED
    ax.annotate("", xy=(5.0, 6.6), xytext=(3.5, 4.95), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(3.9, 6.0, "rejectBooking() [isOwner]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)
    ax.annotate("", xy=(8.6, 7.0), xytext=(7.0, 7.0), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))

    # REQUESTED -> CANCELLED
    ax.annotate("", xy=(5.0, 2.2), xytext=(3.5, 4.05), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(3.7, 2.9, "cancelBooking()\n[isRenter]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)

    # APPROVED -> CANCELLED
    ax.annotate("", xy=(6.0, 2.2), xytext=(6.0, 4.05), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))
    ax.text(6.85, 3.1, "cancelBooking()\n[beforeStartAt]", fontsize=7, ha='center',
            bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=6)
    ax.annotate("", xy=(3.7, 1.8), xytext=(5.0, 1.8), arrowprops=dict(arrowstyle="->", color="black", lw=1.3))

    ax.set_xlim(0.2, 11.4)
    ax.set_ylim(0.8, 8.0)
    out_path = os.path.join(OUT_DIR, "fig2_5_state_machine_booking.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.5: {out_path}")


# ==============================================================================
# 6. FIGURE 2.6: Sơ đồ Tuần tự (UML Sequence Diagram) Báo giá & Đặt xe nguyên tử
# ==============================================================================
def generate_fig2_6():
    fig, ax = plt.subplots(figsize=(11.5, 9.6), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    lifelines = [
        (1.0, ":Khách thuê\n(Renter)"),
        (2.8, ":Web Client\n(Next.js)"),
        (4.7, ":Bookings\nController"),
        (6.7, ":Bookings\nService"),
        (8.7, ":PostgreSQL\n(Prisma DB)"),
        (10.3, ":VietQR\nGateway")
    ]

    for x, label in lifelines:
        box = Rectangle((x - 0.75, 8.4), 1.5, 0.65, facecolor='white', edgecolor='black', linewidth=1.3, zorder=5)
        ax.add_patch(box)
        ax.text(x, 8.72, label, ha='center', va='center', fontsize=8, fontweight='bold', zorder=6)
        ax.plot([x, x], [0.6, 8.4], color='black', linewidth=1.1, linestyle='--', zorder=2)

    def draw_activation(ax, x, y_top, y_bot):
        act = Rectangle((x - 0.08, y_bot), 0.16, y_top - y_bot, facecolor='white', edgecolor='black', linewidth=1.1, zorder=4)
        ax.add_patch(act)

    def draw_sync_msg(ax, x1, x2, y, msg, num=""):
        ax.annotate("", xy=(x2, y), xytext=(x1, y),
                    arrowprops=dict(arrowstyle="-|>", color="black", lw=1.2, mutation_scale=10), zorder=5)
        mx = (x1 + x2) / 2
        label = f"{num} {msg}" if num else msg
        ax.text(mx, y + 0.09, label, ha='center', va='bottom', fontsize=7.2, color='black',
                bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=8)

    def draw_return_msg(ax, x1, x2, y, msg, num=""):
        ax.annotate("", xy=(x2, y), xytext=(x1, y),
                    arrowprops=dict(arrowstyle="->", color="black", lw=1.1, linestyle='--', mutation_scale=10), zorder=5)
        mx = (x1 + x2) / 2
        label = f"{num} {msg}" if num else msg
        ax.text(mx, y + 0.09, label, ha='center', va='bottom', fontsize=7.2, fontstyle='italic', color='black',
                bbox=dict(boxstyle='square,pad=0.1', facecolor='white', edgecolor='none'), zorder=8)

    draw_activation(ax, 1.0, 8.2, 0.9)
    draw_activation(ax, 2.8, 8.0, 1.0)
    draw_activation(ax, 4.7, 7.8, 6.3)
    draw_activation(ax, 6.7, 7.6, 1.4)
    draw_activation(ax, 8.7, 7.4, 2.2)
    draw_activation(ax, 4.7, 4.9, 1.2)
    draw_activation(ax, 10.3, 2.3, 1.6)

    draw_sync_msg(ax, 1.0, 2.8, 8.0, "Chọn khung giờ [startAt, endAt]", "1:")
    draw_sync_msg(ax, 2.8, 4.7, 7.6, "POST /api/v1/pricing/quote", "2:")
    draw_sync_msg(ax, 4.7, 6.7, 7.2, "calculateQuote(dto)", "3:")
    draw_sync_msg(ax, 6.7, 8.7, 6.8, "SELECT VehiclePrice, Calendar", "4:")
    draw_return_msg(ax, 8.7, 6.7, 6.4, "Thông tin xe & lịch bận", "5:")
    draw_return_msg(ax, 6.7, 2.8, 6.0, "QuoteResponseDTO (đơn giá, cọc, voucher)", "6:")
    draw_return_msg(ax, 2.8, 1.0, 5.6, "Hiển thị bảng báo giá minh bạch", "7:")

    draw_sync_msg(ax, 1.0, 2.8, 5.1, "Nhấn 'Xác nhận đặt xe'", "8:")
    draw_sync_msg(ax, 2.8, 4.7, 4.7, "POST /api/v1/bookings (Idempotency-Key)", "9:")
    draw_sync_msg(ax, 4.7, 6.7, 4.3, "createBooking(dto, key)", "10:")
    
    draw_sync_msg(ax, 6.7, 8.7, 3.9, "$transaction: SELECT FOR UPDATE xe", "11:")
    draw_sync_msg(ax, 6.7, 8.7, 3.4, "INSERT Booking (REQUESTED) & Snapshot", "12:")
    draw_sync_msg(ax, 6.7, 8.7, 2.9, "INSERT VehicleCalendar (GiST Range Lock)", "13:")
    draw_return_msg(ax, 8.7, 6.7, 2.5, "COMMIT OK: Booking ID #1024", "14:")

    draw_sync_msg(ax, 6.7, 10.3, 2.1, "generatePaymentQR(bookingId, depositVnd)", "15:")
    draw_return_msg(ax, 10.3, 6.7, 1.7, "QR URL & Payment Reference Code", "16:")

    draw_return_msg(ax, 6.7, 4.7, 1.4, "BookingResponseDTO (Mã đơn & VietQR)", "17:")
    draw_return_msg(ax, 4.7, 2.8, 1.1, "HTTP 201 Created", "18:")
    draw_return_msg(ax, 2.8, 1.0, 0.8, "Hiển thị QR VietQR & Đếm ngược 24h", "19:")

    ax.set_xlim(0.1, 11.2)
    ax.set_ylim(0.4, 9.3)
    out_path = os.path.join(OUT_DIR, "fig2_6_sequence_booking.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.6: {out_path}")


# ==============================================================================
# 7. FIGURE 2.7: Sơ đồ Lớp chi tiết (UML Class Diagram) - Chuẩn kiến trúc không tràn chữ
# ==============================================================================
def generate_fig2_7():
    fig, ax = plt.subplots(figsize=(15.8, 11.5), dpi=300)
    fig.patch.set_facecolor('white')
    ax.set_facecolor('white')
    ax.axis('off')

    class_boxes = {}

    def draw_class(ax, key, x, y_top, w, class_name, attributes, methods, stereotype=""):
        header_h = 0.54 if stereotype else 0.44
        attr_line_h = 0.22
        meth_line_h = 0.22
        attr_h = len(attributes) * attr_line_h + 0.16
        meth_h = len(methods) * meth_line_h + 0.16
        total_h = header_h + attr_h + meth_h

        y_bot = y_top - total_h
        class_boxes[key] = {
            'x': x, 'y_top': y_top, 'y_bot': y_bot, 'w': w, 'h': total_h,
            'left': x - w/2, 'right': x + w/2,
            'center_y': y_top - total_h/2
        }

        # 1. Outer Box
        rect = Rectangle((x - w/2, y_bot), w, total_h, facecolor='white', edgecolor='black', linewidth=1.3, zorder=4)
        ax.add_patch(rect)

        # 2. Separators
        line1_y = y_top - header_h
        ax.plot([x - w/2, x + w/2], [line1_y, line1_y], color='black', linewidth=1.1, zorder=5)

        line2_y = line1_y - attr_h
        ax.plot([x - w/2, x + w/2], [line2_y, line2_y], color='black', linewidth=1.1, zorder=5)

        # 3. Header Text
        if stereotype:
            ax.text(x, y_top - 0.17, stereotype, ha='center', va='center', fontsize=7.2, fontstyle='italic', color='black', zorder=6)
            ax.text(x, y_top - 0.38, class_name, ha='center', va='center', fontsize=9.2, fontweight='bold', color='black', zorder=6)
        else:
            ax.text(x, y_top - 0.24, class_name, ha='center', va='center', fontsize=9.2, fontweight='bold', color='black', zorder=6)

        # 4. Attributes Text
        curr_y = line1_y - 0.16
        for a in attributes:
            ax.text(x - w/2 + 0.14, curr_y, a, ha='left', va='center', fontsize=7.2, fontfamily='DejaVu Sans', color='black', zorder=6)
            curr_y -= attr_line_h

        # 5. Methods Text
        curr_y = line2_y - 0.16
        for m in methods:
            ax.text(x - w/2 + 0.14, curr_y, m, ha='left', va='center', fontsize=7.2, fontfamily='DejaVu Sans', color='black', zorder=6)
            curr_y -= meth_line_h

    def draw_composition(ax, x1, y1, x2, y2, mult1="1", mult2="*"):
        dx = x2 - x1
        dy = y2 - y1
        dist = (dx**2 + dy**2)**0.5
        ux, uy = dx/dist, dy/dist
        
        d_len = 0.24
        d_w = 0.14
        p1 = (x1, y1)
        p2 = (x1 + ux*d_len/2 - uy*d_w/2, y1 + uy*d_len/2 + ux*d_w/2)
        p3 = (x1 + ux*d_len, y1 + uy*d_len)
        p4 = (x1 + ux*d_len/2 + uy*d_w/2, y1 + uy*d_len/2 - ux*d_w/2)

        poly = Polygon([p1, p2, p3, p4], closed=True, facecolor='black', edgecolor='black', zorder=6)
        ax.add_patch(poly)
        ax.plot([x1 + ux*d_len, x2], [y1 + uy*d_len, y2], color='black', linewidth=1.2, zorder=3)

        if mult1:
            ax.text(x1 + ux*0.35 + uy*0.16, y1 + uy*0.35 - ux*0.16, mult1, fontsize=7.5, fontweight='bold', zorder=7)
        if mult2:
            ax.text(x2 - ux*0.25 + uy*0.16, y2 - uy*0.25 - ux*0.16, mult2, fontsize=7.5, fontweight='bold', zorder=7)

    def draw_assoc(ax, x1, y1, x2, y2, mult1="1", mult2="*", label=""):
        ax.plot([x1, x2], [y1, y2], color='black', linewidth=1.1, zorder=3)
        dx = x2 - x1
        dy = y2 - y1
        dist = (dx**2 + dy**2)**0.5
        ux, uy = dx/dist, dy/dist

        if mult1:
            ax.text(x1 + ux*0.28 + uy*0.15, y1 + uy*0.28 - ux*0.15, mult1, fontsize=7.5, fontweight='bold', zorder=7)
        if mult2:
            ax.text(x2 - ux*0.28 + uy*0.15, y2 - uy*0.28 - ux*0.15, mult2, fontsize=7.5, fontweight='bold', zorder=7)
        if label:
            mx, my = (x1 + x2)/2, (y1 + y2)/2
            ax.text(mx - uy*0.18, my + ux*0.18, label, fontsize=7.2, fontstyle='italic', ha='center', va='center',
                    bbox=dict(boxstyle='square,pad=0.12', facecolor='white', edgecolor='none'), zorder=6)

    # --- ROW 1 (y_top = 10.2) ---
    draw_class(ax, 'User', 2.1, 10.2, 2.8, "User",
               ["- id: String [PK]", "- email: String", "- fullName: String", "- role: UserRole"],
               ["+ submitKYC()", "+ createBooking()"],
               stereotype="<<Entity>>")

    draw_class(ax, 'Vehicle', 6.2, 10.2, 3.1, "Vehicle",
               ["- id: String [PK]", "- ownerId: String [FK]", "- make: String", "- pricePerDayVnd: Decimal"],
               ["+ checkAvailability()", "+ blockDates()"],
               stereotype="<<AggregateRoot>>")

    draw_class(ax, 'Booking', 10.5, 10.2, 3.2, "Booking",
               ["- id: String [PK]", "- startAt: DateTime", "- endAt: DateTime", "- status: BookingStatus"],
               ["+ approve()", "+ cancel()", "+ completeTrip()"],
               stereotype="<<AggregateRoot>>")

    draw_class(ax, 'Inspection', 14.3, 10.2, 2.7, "Inspection",
               ["- id: String [PK]", "- type: InspectionType", "- odometerKm: Int", "- isFinalized: Boolean"],
               ["+ finalize(actorId)", "+ check4Angles()"],
               stereotype="<<Entity>>")

    # --- ROW 2 (y_top = 6.6) ---
    draw_class(ax, 'DriverLicense', 2.1, 6.6, 2.8, "DriverLicense",
               ["- id: String [PK]", "- userId: String [FK]", "- licenseNo: String", "- kycStatus: KycStatus"],
               ["+ verify(adminId)"],
               stereotype="<<Entity>>")

    draw_class(ax, 'VehicleCalendar', 6.2, 6.6, 3.1, "VehicleCalendar",
               ["- id: String [PK]", "- vehicleId: String [FK]", "- duration: tstzrange", "- bookingId: String? [FK]"],
               ["+ checkConflictGiST()"],
               stereotype="<<Entity>>")

    draw_class(ax, 'PricingSnapshot', 10.5, 6.6, 3.2, "PricingSnapshot",
               ["- id: String [PK]", "- bookingId: String [FK, 1-1]", "- baseDailyVnd: Decimal", "- totalVnd: Decimal"],
               ["+ freezePrice()"],
               stereotype="<<Immutable>>")

    draw_class(ax, 'InspectionPhoto', 14.3, 6.6, 2.7, "InspectionPhoto",
               ["- id: String [PK]", "- angle: PhotoAngle", "- s3StorageKey: String"],
               ["+ verifyChecksum()"],
               stereotype="<<Entity>>")

    # --- ROW 3 (y_top = 3.3) ---
    draw_class(ax, 'Review', 2.1, 3.3, 2.8, "Review",
               ["- id: String [PK]", "- bookingId: String [FK]", "- rating: Int (1..5)", "- comment: String"],
               ["+ postReview()"],
               stereotype="<<Entity>>")

    draw_class(ax, 'VehiclePhoto', 6.2, 3.3, 3.1, "VehiclePhoto",
               ["- id: String [PK]", "- vehicleId: String [FK]", "- s3Url: String", "- isPrimary: Boolean"],
               ["+ setPrimary()"],
               stereotype="<<Entity>>")

    draw_class(ax, 'Payment', 10.5, 3.3, 3.2, "Payment",
               ["- id: String [PK]", "- bookingId: String [FK]", "- amountVnd: Decimal", "- status: PaymentStatus"],
               ["+ createVietQR()", "+ settleRefund()"],
               stereotype="<<Entity>>")

    draw_class(ax, 'KeylessOperation', 14.3, 3.3, 2.7, "KeylessOperation",
               ["- id: String [PK]", "- bookingId: String [FK]", "- command: Command", "- status: Status"],
               ["+ execute()", "+ reconcile()"],
               stereotype="<<Entity>>")

    # Boxes
    u = class_boxes['User']
    v = class_boxes['Vehicle']
    b = class_boxes['Booking']
    i = class_boxes['Inspection']
    dl = class_boxes['DriverLicense']
    vc = class_boxes['VehicleCalendar']
    ps = class_boxes['PricingSnapshot']
    ip = class_boxes['InspectionPhoto']
    rev = class_boxes['Review']
    vp = class_boxes['VehiclePhoto']
    pay = class_boxes['Payment']
    ko = class_boxes['KeylessOperation']

    # --- ROW 1 HORIZONTAL RELATIONSHIPS ---
    draw_assoc(ax, u['right'], 9.3, v['left'], 9.3, "1", "0..*", label="owns")
    draw_assoc(ax, v['right'], 9.3, b['left'], 9.3, "1", "0..*", label="receives")

    # Booking 1 ◆-- 0..2 Inspection (inspects)
    ax.plot([b['right'], i['left']], [9.3, 9.3], color='black', linewidth=1.2, zorder=3)
    poly = Polygon([[b['right'], 9.3],
                    [b['right'] + 0.12, 9.38],
                    [b['right'] + 0.24, 9.3],
                    [b['right'] + 0.12, 9.22]], closed=True, facecolor='black', edgecolor='black', zorder=6)
    ax.add_patch(poly)
    ax.text(b['right'] + 0.32, 9.48, "1", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text(i['left'] - 0.30, 9.48, "0..2", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text((b['right'] + i['left'])/2, 9.68, "inspects", fontsize=7.2, fontstyle='italic', ha='center',
            bbox=dict(boxstyle='square,pad=0.12', facecolor='white', edgecolor='none'), zorder=6)

    # User 1 -- 0..* Booking (rents - arch over Col 2 Vehicle)
    ax.plot([u['x'], u['x'], b['x'], b['x']], [u['y_top'], 11.0, 11.0, b['y_top']], color='black', linewidth=1.1, zorder=3)
    ax.text(u['x'] + 0.16, 10.5, "1", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text(b['x'] - 0.28, 10.5, "0..*", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text((u['x'] + b['x'])/2, 11.16, "rents (as Renter)", fontsize=7.5, fontstyle='italic', ha='center',
            bbox=dict(boxstyle='square,pad=0.12', facecolor='white', edgecolor='none'), zorder=6)

    # --- VERTICAL COLUMNS ---
    draw_assoc(ax, u['x'], u['y_bot'], dl['x'], dl['y_top'], "1", "0..1", label="submits")
    draw_assoc(ax, dl['x'], dl['y_bot'], rev['x'], rev['y_top'], "1", "0..*", label="authors")

    draw_composition(ax, v['x'], v['y_bot'], vc['x'], vc['y_top'], "1", "0..*")
    draw_composition(ax, vc['x'], vc['y_bot'], vp['x'], vp['y_top'], "1", "1..*")

    draw_composition(ax, b['x'], b['y_bot'], ps['x'], ps['y_top'], "1", "1")
    draw_assoc(ax, ps['x'], ps['y_bot'], pay['x'], pay['y_top'], "1", "1..*", label="escrows")

    draw_composition(ax, i['x'], i['y_bot'], ip['x'], ip['y_top'], "1", "4..*")

    # --- ROW 3 HORIZONTAL RELATIONSHIPS ---
    ax.plot([pay['right'], ko['left']], [2.4, 2.4], color='black', linewidth=1.1, zorder=3)
    ax.text(pay['right'] + 0.22, 2.58, "1", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text(ko['left'] - 0.28, 2.58, "0..*", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text((pay['right'] + ko['left'])/2, 2.18, "operates", fontsize=7.2, fontstyle='italic', ha='center',
            bbox=dict(boxstyle='square,pad=0.12', facecolor='white', edgecolor='none'), zorder=6)

    # Booking to Review: via clean underpass below Row 3 (at y = 1.0)
    ax.plot([b['left'] - 0.2, b['left'] - 0.2, rev['x'] + 0.5, rev['x'] + 0.5],
            [b['center_y'], 1.0, 1.0, rev['y_bot']], color='black', linewidth=1.1, zorder=3)
    ax.text(rev['x'] + 0.65, 1.15, "0..2", fontsize=7.5, fontweight='bold', zorder=7)
    ax.text((b['left'] + rev['x'])/2, 0.78, "reviews (per booking)", fontsize=7.2, fontstyle='italic', ha='center',
            bbox=dict(boxstyle='square,pad=0.12', facecolor='white', edgecolor='none'), zorder=6)

    ax.set_xlim(0.4, 16.0)
    ax.set_ylim(0.5, 11.6)
    out_path = os.path.join(OUT_DIR, "fig2_7_class_diagram_detailed.png")
    plt.savefig(out_path, bbox_inches='tight', facecolor='white', dpi=300)
    plt.close()
    print(f"Generated Figure 2.7: {out_path}")


if __name__ == "__main__":
    generate_fig2_1()
    generate_fig2_2()
    generate_fig2_3()
    generate_fig2_4()
    generate_fig2_5()
    generate_fig2_6()
    generate_fig2_7()
    print("ALL 7 STANDARD UML DIAGRAMS GENERATED SUCCESSFULLY!")
