from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, FancyBboxPatch

out=Path(__file__).parent;out.mkdir(exist_ok=True)
plt.rcParams['font.family']='DejaVu Sans'

def canvas(height=13, inchheight=8.5):
    fig,ax=plt.subplots(figsize=(7,inchheight),dpi=300)
    ax.set_xlim(0,10);ax.set_ylim(0,height);ax.axis('off')
    fig.subplots_adjust(left=.02,right=.98,top=.98,bottom=.02)
    return fig,ax
def box(ax,x,y,title,lines,w=3.8,h=2.1):
    ax.add_patch(Rectangle((x-w/2,y-h/2),w,h,facecolor='white',edgecolor='black',lw=1.2,zorder=4))
    ax.plot([x-w/2,x+w/2],[y+h/2-.48]*2,color='black',lw=1,zorder=5)
    ax.text(x,y+h/2-.24,title,ha='center',va='center',fontsize=10.2,fontweight='bold',zorder=6)
    for i,line in enumerate(lines):
        ax.text(x-w/2+.12,y+h/2-.73-i*.30,line,ha='left',va='center',fontsize=8.8,zorder=6)
def route(ax,points,start='',end='',label='',labelpos=None,crow=False):
    ax.plot(*zip(*points),color='black',lw=1.1,zorder=2)
    # Multiplicities sit near their own endpoint, never inside a class box.
    import numpy as np
    for idx,txt in [(0,start),(-1,end)]:
        if not txt:continue
        pt=np.array(points[idx],dtype=float);other=np.array(points[1 if idx==0 else -2],dtype=float)
        direction=other-pt;direction/=max(np.linalg.norm(direction),.001)
        normal=np.array([-direction[1],direction[0]])
        pos=pt+direction*.30+normal*.20
        ax.text(*pos,txt,ha='center',va='center',fontsize=8.5,bbox=dict(facecolor='white',edgecolor='none',pad=.4),zorder=7)
        if crow:
            tip=pt+direction*.03;base=pt+direction*.18
            if '*' in txt or txt=='0..4':
                for offset in [-.10,0,.10]:ax.plot([base[0],(tip+normal*offset)[0]],[base[1],(tip+normal*offset)[1]],color='black',lw=.8,zorder=3)
            else:
                a=base-normal*.09;b=base+normal*.09;ax.plot([a[0],b[0]],[a[1],b[1]],color='black',lw=.8,zorder=3)
    if label:ax.text(*labelpos,label,ha='center',va='center',fontsize=8.4,bbox=dict(facecolor='white',edgecolor='none',pad=.5),zorder=7)
def save(fig,name):
    fig.savefig(out/name,facecolor='white',dpi=300);plt.close(fig)

def core(physical=False):
    fig,ax=canvas(13.8,7.5 if physical else 8.5)
    if physical:
        cards=[('users',['PK id: UUID','name: text','is_admin: boolean']),('vehicles',['PK id: UUID','FK owner_id → users.id','price_per_day_vnd: bigint']),('bookings',['PK id: UUID','FK vehicle_id → vehicles.id','FK renter_id, owner_id → users.id','status: BookingStatus']),('vehicle_calendar',['PK id: UUID','FK vehicle_id → vehicles.id','FK booking_id?: UUID [UQ]','start_at, end_at: timestamptz']),('pricing_snapshots',['PK id: UUID','FK booking_id → bookings.id [UQ]','subtotal_vnd, total_vnd: bigint']),('payments',['PK id: UUID','FK booking_id → bookings.id','FK renter_id → users.id','status: PaymentStatus'])]
    else:
        cards=[('User',['id: UUID','name: String','isAdmin: Boolean']),('Vehicle',['id, ownerId: UUID','status: VehicleStatus','pricePerDayVnd: BigInt']),('Booking',['id, vehicleId: UUID','renterId, ownerId: UUID','status: BookingStatus','requestExpiresAt: DateTime']),('VehicleCalendar',['id, vehicleId: UUID','bookingId: UUID? [unique]','startAt, endAt: DateTime','releasedAt: DateTime?']),('PricingSnapshot',['id, bookingId: UUID','bookingId: unique','subtotalVnd, totalVnd: BigInt']),('Payment',['id, bookingId, renterId: UUID','amountVnd: BigInt','status: PaymentStatus'])]
    centers=[(2.25,12),(7.75,12),(2.25,7.9),(7.75,7.9),(2.25,3.8),(7.75,3.8)]
    for (title,fields),(x,y) in zip(cards,centers):box(ax,x,y,title,fields,w=4.2,h=2.1)
    route(ax,[(4.35,12),(5.65,12)],'1','0..*','owns',(5,12.5),physical)
    route(ax,[(2.25,10.95),(2.25,8.95)],'1','0..*','renter / owner',(1.2,9.95),physical)
    route(ax,[(7.75,10.95),(7.75,8.95)],'1','0..*',crow=physical)
    route(ax,[(5.65,11.15),(4.9,10.5),(4.9,9.4),(3.6,9.4),(3.6,8.95)],'1','0..*','vehicle',(4.65,10),physical)
    route(ax,[(4.35,7.9),(5.65,7.9)],'0..1','0..1',crow=physical)
    route(ax,[(2.25,6.85),(2.25,4.85)],'1','0..1',crow=physical)
    route(ax,[(4.35,7.1),(4.9,6.5),(7.75,6.5),(7.75,4.85)],'1','0..*','booking',(5.7,6.7),physical)
    if physical:
        note='PK: khóa chính; FK: khóa ngoại; UQ: duy nhất; ?: cho phép null.\nMỗi nhãn cạnh ghi số bản ghi ở đầu tương ứng.\nGiST: các lịch released_at IS NULL của cùng xe không giao nhau.\nCác bảng vận hành và media được trình bày ở sơ đồ kế tiếp.'
    else:
        note='Mỗi đầu liên kết ghi bội số UML riêng; thuộc tính được rút gọn.\nHai quan hệ renter/owner từ User đến Booking được trình bày gộp.\nPricingSnapshot và calendar là quan hệ tùy chọn trong Prisma schema.\nPhương thức nghiệp vụ nằm trong các NestJS service.'
    ax.text(5,1.3,note,ha='center',va='center',fontsize=8.7,linespacing=1.5)
    save(fig,'erd-core.png' if physical else 'class-core.png')

def operations(physical=False):
    fig,ax=canvas(14.2)
    if physical:
        cards=[('driver_licenses',['PK id: UUID','FK user_id → users.id [UQ]','license_number: text [UQ]']),('reviews',['PK id: UUID','FK booking_id → bookings.id','FK author_id → users.id','UQ (booking_id, author_id)']),('inspections',['PK id: UUID','FK booking_id → bookings.id','UQ (booking_id, type)']),('inspection_photos',['PK (inspection_id, angle)','FK inspection_id → inspections.id','FK media_id → media_objects.id']),('vehicle_photos',['PK (vehicle_id, media_id)','FK vehicle_id → vehicles.id','FK media_id → media_objects.id']),('keyless_operations',['PK id: UUID','FK booking_id → bookings.id','action, status: enum'])]
    else:
        cards=[('DriverLicense',['id, userId: UUID','userId: unique','status: KycStatus']),('Review',['id, bookingId, authorId: UUID','score: Int (1..5)','unique(bookingId, authorId)']),('Inspection',['id, bookingId: UUID','type: InspectionType','unique(bookingId, type)']),('InspectionPhoto',['inspectionId, mediaId: UUID','angle: InspectionAngle','PK(inspectionId, angle)']),('VehiclePhoto',['vehicleId, mediaId: UUID','position: Int','PK(vehicleId, mediaId)']),('KeylessOperation',['id, bookingId: UUID','action: KeylessAction','status: KeylessOperationStatus'])]
    centers=[(2.25,12.6),(7.75,12.6),(2.25,9),(7.75,9),(2.25,5.4),(7.75,5.4)]
    for (title,fields),(x,y) in zip(cards,centers):box(ax,x,y,title,fields,w=4.2,h=2.1)
    route(ax,[(4.35,9),(5.65,9)],'1','0..4',crow=physical)
    note='Liên kết đến các thực thể ở sơ đồ trước:\nUser 1 — 0..1 DriverLicense; User 1 — 0..* Review (author).\nVehicle 1 — 0..* VehiclePhoto.\nBooking 1 — 0..* Review; nghiệp vụ tối đa hai tác giả của chuyến.\nBooking 1 — 0..* Inspection; unique(bookingId, type) giới hạn hai loại.\nBooking 1 — 0..* KeylessOperation.\nMediaObject 1 — 0..* VehiclePhoto / InspectionPhoto (qua mediaId).'
    if physical:note+='\nmedia_objects: PK id, FK uploader_id, vehicle_id?, booking_id?.\nẢnh và tiện nghi tách bảng con; snapshot lưu giá lịch sử có chủ đích.'
    ax.text(5,2.35,note,ha='center',va='center',fontsize=8.5,linespacing=1.5)
    save(fig,'erd-operations.png' if physical else 'class-operations.png')

def architecture():
    fig,ax=canvas(14,9)
    def card(x,y,title,body,w=7.6,h=1.25):
        ax.add_patch(FancyBboxPatch((x-w/2,y-h/2),w,h,boxstyle='round,pad=.03,rounding_size=.08',facecolor='white',edgecolor='black',lw=1.2,zorder=3))
        ax.text(x,y+.27,title,ha='center',va='center',fontsize=10.3,fontweight='bold',zorder=4)
        ax.text(x,y-.23,body,ha='center',va='center',fontsize=8.8,zorder=4)
    def arrow(a,b,label,pos):
        ax.annotate('',xy=b,xytext=a,arrowprops=dict(arrowstyle='->',color='black',lw=1.2))
        ax.text(*pos,label,ha='center',va='center',fontsize=8.6,bbox=dict(facecolor='white',edgecolor='none',pad=1))
    card(5,12.8,'Trình duyệt người dùng','Renter / Owner / Admin • giao diện responsive')
    card(5,10.55,'Next.js Web — cổng 3000','App Router, React • /api/v1/* proxy đến NestJS')
    arrow((5,12.15),(5,11.2),'HTTP / cookie HttpOnly',(5,11.7))
    card(5,7.95,'NestJS API — cổng 4000','Session / CSRF / Admin / quyền sở hữu / DTO validation\nAuth, Users, Vehicles, Pricing, Bookings, Payments,\nInspections, Keyless, Reviews • transaction + DTO projection',h=2.0)
    arrow((5,9.9),(5,8.98),'REST + OpenAPI',(5,9.45))
    card(2.6,4.95,'PostgreSQL 18','Prisma • 22 model\nGiST + transaction + snapshot',w=4.25,h=1.6)
    card(7.4,4.95,'MinIO S3','Private bucket\nPresigned PUT / GET',w=4.25,h=1.6)
    arrow((3,6.95),(2.6,5.78),'Prisma / SQL',(2.4,6.35))
    arrow((7,6.95),(7.4,5.78),'S3 SDK',(7.6,6.35))
    card(2.6,2.2,'Thanh toán Sandbox','HMAC webhook; simulate chỉ dev/test\nĐúng renter + CSRF',w=4.25,h=1.6)
    card(7.4,2.2,'Keyless Simulator','UNLOCK / LOCK\nKiểm trạng thái và khung giờ',w=4.25,h=1.6)
    arrow((.9,7.95),(.25,7.95),'',(.4,7.5))
    ax.plot([.25,.25,2.6],[7.95,3.4,3.4],color='black',lw=1)
    arrow((2.6,3.4),(2.6,3.02),'adapter',(1.4,3.45))
    ax.plot([9.1,9.75,9.75,7.4],[7.95,7.95,3.4,3.4],color='black',lw=1)
    arrow((7.4,3.4),(7.4,3.02),'adapter',(8.7,3.45))
    ax.text(5,.65,'Trình duyệt upload/download trực tiếp MinIO bằng URL có chữ ký do API cấp.\nGoogle OIDC là tích hợp tùy cấu hình; chưa thay thế nghiệm thu đăng nhập live.\nDocker Compose dựng DB/storage; web/API chạy bằng Node.js ở local.',ha='center',va='center',fontsize=8.5,linespacing=1.5)
    save(fig,'architecture.png')

architecture();core();operations();core(True);operations(True)
print(out)
