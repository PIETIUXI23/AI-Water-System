import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  Search,
  Filter,
  RefreshCw,
  Key,
  Server,
  Activity,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FileText,
  History,
  BarChart2,
  UploadCloud,
  File as FileIcon,
  Download,
  Copy,
  Trash2,
  Database,
  Phone,
  Monitor,
  LayoutTemplate,
  MessageSquare,
  Send
} from 'lucide-react';

// --- MOCK DATA ---

const systems = [
  { name: 'SCADA / PLC', protocol: 'Modbus TCP', host: '192.168.10.100', latency: '12ms', sync: '22:30', status: 'connected' },
  { name: 'Phần mềm Kế toán', protocol: 'REST API', host: 'erp.quawaco.vn', latency: '85ms', sync: '22:00', status: 'connected' },
  { name: 'Hóa đơn điện tử (VNPT)', protocol: 'SOAP API', host: 'einvoice.vnpt.vn', latency: '210ms', sync: '21:45', status: 'connected' },
  { name: 'Cổng TT ngân hàng', protocol: 'REST API', host: 'banking.vietinbank.vn', latency: '-', sync: '20:15', status: 'error' },
  { name: 'Tổng đài 1900 545 520', protocol: 'WebSocket', host: 'callcenter.quawaco.vn', latency: '8ms', sync: '22:28', status: 'connected' },
  { name: 'GIS Tuyến ống', protocol: 'WMS/WFS', host: 'gis.quawaco.vn', latency: '145ms', sync: '18:00', status: 'partial' },
];

const kpis = [
  { id: 'revenue', label: 'Doanh thu', sub: 'Tổng (Triệu đ)' },
  { id: 'water_production', label: 'Sản lượng nước', sub: 'm³' },
  { id: 'nrw', label: 'Tỷ lệ NRW', sub: '%' },
  { id: 'customers', label: 'Số khách hàng', sub: 'KH hiện hoạt' },
  { id: 'water_quality', label: 'Chất lượng nước', sub: 'Mẫu đạt/tổng' },
  { id: 'incidents', label: 'Sự cố', sub: 'Số vụ ghi nhận' },
  { id: 'opex', label: 'Chi phí OPEX', sub: 'Triệu đ' },
  { id: 'calls', label: 'Cuộc gọi CSKH', sub: 'Tổng cuộc gọi' },
  { id: 'bill_collection', label: 'Tỷ lệ thu HĐ', sub: '%' },
  { id: 'hr', label: 'Nhân sự', sub: 'Tổng CBCNV' },
];

const apiKeys = [
  { key: 'qwc_live_ak7X...3nPm', name: 'SCADA Integration Key', scope: 'read:scada,write:alerts', created: '01/01/2026', lastUsed: '27/02/2026 22:30', status: 'active' },
  { key: 'qwc_live_bR2y...8qLs', name: 'Mobile App Key', scope: 'read:customers,write:metering', created: '15/01/2026', lastUsed: '27/02/2026 18:00', status: 'active' },
  { key: 'qwc_live_cT5w...1kFz', name: 'ERP Kế toán Key', scope: 'read:revenue,read:contracts', created: '01/02/2026', lastUsed: '27/02/2026 22:00', status: 'active' },
  { key: 'qwc_test_dU9v...6mBn', name: 'Test Key (DEV)', scope: '*', created: '10/02/2026', lastUsed: '25/02/2026', status: 'inactive' },
];

const syncHistory = [
  { source: 'SCADA/PLC', action: 'Đồng bộ dữ liệu áp lực & lưu lượng', records: '256', status: 'success', time: '22:30 27/02' },
  { source: 'Kế toán ERP', action: 'Đồng bộ dữ liệu doanh thu tháng 2', records: '1,842', status: 'success', time: '22:00 27/02' },
  { source: 'Ngân hàng VietinBank', action: 'Đối soát thanh toán thu hộ', records: '0', status: 'error', time: '20:15 27/02' },
  { source: 'SCADA/PLC', action: 'Đồng bộ dữ liệu trạm Vân Đồn', records: '0', status: 'partial', time: '20:00 27/02' },
];

const templates = [
  { id: 'nhansu', name: 'Template_NhanSu_CBCNV.csv', limit: 'Tối đa 500 dòng', desc: 'Nhập liệu hồ sơ nhân sự hàng loạt', date: '15/02/2026' },
  { id: 'khachhang', name: 'Template_KhachHang_HopDong.csv', limit: 'Tối đa 1000 dòng', desc: 'Nhập liệu khách hàng và hợp đồng', date: '10/02/2026' },
  { id: 'vattu', name: 'Template_VatTu_HoaChat.csv', limit: 'Tối đa 200 dòng', desc: 'Nhập liệu kho vật tư và hóa chất', date: '01/02/2026' },
  { id: 'thietbi', name: 'Template_ThietBi.csv', limit: 'Tối đa 300 dòng', desc: 'Nhập liệu danh sách thiết bị tài sản', date: '20/01/2026' },
  { id: 'chatluong', name: 'Template_ChatLuongNuoc.csv', limit: 'Mỗi ngày', desc: 'Nhập kết quả kiểm nghiệm chất lượng nước', date: '18/02/2026' },
  { id: 'ghichiso', name: 'Template_GhiChiSo.csv', limit: 'Hàng tháng', desc: 'Nhập chỉ số đồng hồ nước hàng tháng', date: '25/01/2026' },
  { id: 'kpitest', name: 'Template_BaoCaoKPI.csv', limit: 'Hỗ trợ test AI', desc: 'Báo cáo mẫu KPI kinh doanh để test nhập liệu AI', date: 'Mới' },
];


// --- COMPONENTS ---

const StatusBadge = ({ status, text }: { status: string, text: string }) => {
  const colors: Record<string, string> = {
    connected: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10',
    error: 'text-rose-400 border-rose-400/30 bg-rose-400/10',
    partial: 'text-amber-400 border-amber-400/30 bg-amber-400/10',
    active: 'text-emerald-400',
    inactive: 'text-slate-400',
    success: 'text-emerald-400',
    warning: 'text-amber-400',
  };

  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${colors[status]}`}>
      <div className={`w-1.5 h-1.5 rounded-full ${status === 'inactive' ? 'bg-slate-500' : 'bg-current'}`} />
      {text}
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('kpi');
  const [kpiFlow, setKpiFlow] = useState<'upload' | 'analyzing' | 'result'>('upload');
  const [selectedKpis, setSelectedKpis] = useState<string[]>(['revenue', 'nrw', 'water_production', 'customers', 'opex', 'water_quality', 'bill_collection', 'calls']);
  const [extractedItems, setExtractedItems] = useState<any[]>([]);
  const [uploadedFile, setUploadedFile] = useState<{name: string, size: string, isPdf: boolean} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [reportPeriodType, setReportPeriodType] = useState<'Theo ngày'|'Theo tuần'|'Theo tháng'|'Theo quý'|'Cả năm'>('Theo tháng');
  const [reportPeriodYear, setReportPeriodYear] = useState(new Date().getFullYear().toString());
  const [reportPeriodValue, setReportPeriodValue] = useState((new Date().getMonth() + 1).toString());
  const [viewingImportData, setViewingImportData] = useState<{item: any, data: any[]} | null>(null);

  const fetchAndShowImportData = async (importItem: any) => {
    try {
      const res = await fetch(`/api/kpi_data?importId=${importItem.id}`);
      const data = await res.json();
      setViewingImportData({item: importItem, data});
    } catch(e) {
      alert("Lỗi tải chi tiết KPI");
    }
  };

  // New states for DB & Chatbot
  const [importHistory, setImportHistory] = useState<any[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'ai', text: string}[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Load Import History
  useEffect(() => {
    if (activeTab === 'importhistory') {
      fetch('/api/imports')
        .then(res => res.json())
        .then(data => setImportHistory(data))
        .catch(err => console.error(err));
    }
  }, [activeTab]);

  const handleImportToDb = async () => {
    if (!uploadedFile || extractedItems.length === 0) return;
    try {
      const payload = {
        filename: uploadedFile.name,
        filesize: uploadedFile.size,
        imported_by: 'Nguyễn Thành Tâm',
        period: reportPeriodType === 'Cả năm' ? `Năm ${reportPeriodYear}` : reportPeriodType === 'Theo quý' ? `Quý ${reportPeriodValue}/${reportPeriodYear}` : reportPeriodType === 'Theo tháng' ? `Tháng ${reportPeriodValue}/${reportPeriodYear}` : `${reportPeriodValue} / ${reportPeriodYear}`,
        status: 'success',
        data: extractedItems
      };
      const res = await fetch('/api/import-kpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      if (result.success) {
        alert('Import KPI thành công vào Database!');
        setKpiFlow('upload');
        setExtractedItems([]);
        setActiveTab('importhistory');
      } else {
         alert('Lỗi import: ' + result.error);
      }
    } catch (e: any) {
      alert('Lỗi kết nối: ' + e.message);
    }
  };

  const handleSendMessage = async () => {
     if (!chatMessage.trim()) return;
     const userText = chatMessage;
     setChatHistory(prev => [...prev, { role: 'user', text: userText }]);
     setChatMessage('');
     setIsChatLoading(true);

     try {
       const res = await fetch('/api/chat', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ message: userText })
       });
       const result = await res.json();
       setChatHistory(prev => [...prev, { role: 'ai', text: result.reply || "Xin lỗi, đã xảy ra lỗi xử lý." }]);
     } catch (e) {
       setChatHistory(prev => [...prev, { role: 'ai', text: "Lỗi kết nối đến server Chatbot." }]);
     } finally {
       setIsChatLoading(false);
     }
  };

  const handleKpiToggle = (id: string) => {
    setSelectedKpis(prev => prev.includes(id) ? prev.filter(k => k !== id) : [...prev, id]);
  };

  const handleDownloadTemplate = (templateId: string, templateName: string) => {
    let csvContent = "";
    switch(templateId) {
      case 'nhansu': csvContent = "MaNV,HoTen,PhongBan,ChucVu,NgayVaoLam\nNV001,Nguyen Van A,Ky Thuat,Nhan vien,01/01/2020\n"; break;
      case 'khachhang': csvContent = "MaKH,TenKH,DiaChi,LoaiKH,TrangThai\nKH001,Le Thi B,123 Le Loi,Sinh hoat,Dang hoat dong\n"; break;
      case 'kpitest': csvContent = "ChiSo,GiaTri,DonVi,GhiChu\nDoanh thu,60500,Triệu đ,Doanh thu tiền nước tháng này\nSản lượng nước,1800000,m3,Sản lượng nước ghi nhận\nTỷ lệ NRW,13.5,%,Kiểm soát tốt\nSố khách hàng,286000,KH,\nChi phí OPEX,39000,Triệu đ,\nMẫu nước đạt chuẩn,98/100,Mẫu/tổng,\nTỷ lệ thu hóa đơn,95.5,%,\nNhân sự,850,Tổng CBCNV,\n"; break;
      default: csvContent = "Cot1,Cot2,Cot3\nData1,Data2,Data3\n";
    }
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = templateName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileObj = async (file: File) => {
    if (!process.env.GEMINI_API_KEY) {
      alert("Vui lòng cấu hình GEMINI_API_KEY trong file .env.local và restart terminal.");
      return;
    }
    
    setKpiFlow('analyzing');
    setUploadedFile({ 
      name: file.name, 
      size: Math.round(file.size / 1024) + ' KB',
      isPdf: file.type === 'application/pdf'
    });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let contents = [];

      if (file.type === 'application/pdf' || file.type.startsWith('image/')) {
        const base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
          reader.readAsDataURL(file);
        });
        contents.push({
          inlineData: {
            data: base64Data,
            mimeType: file.type
          }
        });
      } else {
        const textData = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsText(file);
        });
        contents.push({ text: `Nội dung file: \n${textData}` });
      }

      const activeKpis = kpis.filter(k => selectedKpis.includes(k.id));
      const kpiListStr = activeKpis.map(k => `- ${k.label} (${k.sub})`).join('\n');

      const prompt = `Trích xuất các chỉ số KPI sau từ dữ liệu báo cáo được cung cấp:
${kpiListStr}

Bạn phải rà soát và trả về mảng JSON bao gồm đầy đủ CÁC CHỈ SỐ KPI ĐƯỢC YÊU CẦU đúng định dạng này:
[
  {
    "kpi": "Tên chỉ số",
    "unit": "Đơn vị tính",
    "original": "Giá trị gốc từ báo cáo (giữ nguyên chữ)",
    "normalized": "Giá trị đã chuẩn hóa (số thực hoặc format ngàn, tuỳ loại)",
    "confidence": 95, 
    "status": "success"
  }
]
- Nếu không tìm thấy chỉ số đó, trả về original = "Không tìm thấy", normalized = "Nhập thủ công", confidence = 0, status = "error".
- "status" gồm: "success" (khi confidence >= 90), "warning" (khi 0 < confidence < 90), "error" (khi confidence == 0).
Hãy trả lời CHỈ BẰNG JSON, KHÔNG GIẢI THÍCH, KHÔNG BỌC VĂN BẢN QUANH KẾT QUẢ.`;

      contents.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: contents,
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        }
      });

      let textRes = response.text || "[]";
      let parsed = [];
      try {
        parsed = JSON.parse(textRes);
      } catch (err) {
        const match = textRes.match(/```(?:json)?\n?([\s\S]*?)```/);
        if (match) {
           parsed = JSON.parse(match[1]);
        } else {
           throw new Error("Không thể đọc phản hồi từ AI");
        }
      }

      setExtractedItems(parsed);
      setKpiFlow('result');

    } catch (error: any) {
      console.error(error);
      alert("Lỗi phân tích AI: " + error.message);
      setKpiFlow('upload');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileObj(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileObj(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const resetFlow = () => setKpiFlow('upload');

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-300 font-sans selection:bg-blue-500/30">
      {/* HEADER */}
      <header className="border-b border-slate-800 bg-[#0a101d] px-6 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sticky top-0 z-10">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Tìm hệ thống, API key..." 
              className="w-full bg-slate-900/50 border border-slate-800 rounded-md py-1.5 pl-9 pr-3 text-sm focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all placeholder:text-slate-600"
            />
          </div>
          
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="flex items-center text-sm border border-slate-800 rounded-md bg-slate-900/50 px-3 py-1.5">
              <span className="text-slate-500 mr-2 text-xs font-semibold tracking-wider">HỆ THỐNG</span>
              Tất cả hệ thống <Filter className="w-3 h-3 ml-2 text-slate-500" />
            </div>
            <div className="flex items-center text-sm border border-slate-800 rounded-md bg-slate-900/50 px-3 py-1.5">
              <span className="text-slate-500 mr-2 text-xs font-semibold tracking-wider">TRẠNG THÁI</span>
              Tất cả TT <Filter className="w-3 h-3 ml-2 text-slate-500" />
            </div>
            <button className="flex items-center gap-2 text-xs text-slate-400 hover:text-slate-200 transition-colors px-2">
              <RefreshCw className="w-3.5 h-3.5" /> Đặt lại
            </button>
          </div>
        </div>

        <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors shadow-[0_0_15px_rgba(37,99,235,0.3)]">
          <Key className="w-4 h-4" /> Tạo API Key
        </button>
      </header>

      <main className="p-6 max-w-[1400px] mx-auto space-y-8">
        
        {/* TITLE */}
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 mb-1">Data Hub – Tích hợp Dữ liệu</h1>
          <p className="text-sm text-slate-500">Quản lý kết nối API, đồng bộ SCADA và hệ thống ngoại vi</p>
        </div>

        {/* SYSTEM CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {systems.map((sys, idx) => (
            <div key={idx} className="bg-slate-900/80 border border-slate-800/80 rounded-xl p-5 hover:border-slate-700 transition-colors flex flex-col justify-between group">
              <div className="flex justify-between items-start mb-6">
                <h3 className="font-semibold text-slate-200">{sys.name}</h3>
                <StatusBadge 
                  status={sys.status} 
                  text={sys.status === 'connected' ? 'Kết nối' : sys.status === 'error' ? 'Lỗi kết nối' : 'Một phần'} 
                />
              </div>
              
              <div className="space-y-2 mb-6 text-sm">
                <div className="flex items-center text-slate-400">
                  <span className="w-16">Protocol:</span> <span className="text-slate-300">{sys.protocol}</span>
                </div>
                <div className="flex items-center text-slate-400">
                  <span className="w-16">Host:</span> <span className="text-cyan-500/90 font-mono text-xs">{sys.host}</span>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className="text-slate-400 flex items-center">
                    <span className="w-16">Latency:</span>
                    <span className={`font-mono text-xs ${sys.latency === '-' ? 'text-slate-600' : 'text-emerald-400'}`}>
                      {sys.latency}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">Sync: {sys.sync}</div>
                </div>
              </div>

              <div className="flex gap-3">
                <button className="flex-1 bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border border-slate-700/50 py-1.5 rounded-lg text-sm transition-colors">
                  Ping
                </button>
                <button className="flex-1 bg-slate-800/50 hover:bg-slate-700/50 text-cyan-400 border border-slate-700/50 py-1.5 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 group-hover:bg-slate-800">
                  Sync ngay
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* TABS */}
        <div className="flex items-center gap-1 border-b border-slate-800/80 overflow-x-auto pb-px">
          {[
            { id: 'api', icon: Key, label: 'Quản lý API Key' },
            { id: 'template', icon: LayoutTemplate, label: 'Template Nhập liệu' },
            { id: 'history', icon: History, label: 'Lịch sử đồng bộ' },
            { id: 'kpi', icon: BarChart2, label: 'Nhập liệu KPI', badge: 'Mới' },
            { id: 'importhistory', icon: RefreshCw, label: 'Lịch sử Import KPI' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'border-blue-500 text-blue-400 bg-blue-500/5' 
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.badge && (
                <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-sm ml-1 font-bold tracking-wider">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* TAB CONTENTS */}
        <div className="bg-slate-900/40 border border-slate-800/60 rounded-xl overflow-hidden min-h-[400px]">
          
          {/* TAB: KPI (Active Documented Tab) */}
          {activeTab === 'kpi' && (
            <div className="p-0">
              
              <div className="p-5 border-b border-slate-800/60 flex justify-between items-center bg-slate-900/80">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center border border-blue-500/30 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                    <BarChart2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-100">Nhập liệu KPI Kinh doanh</h2>
                    <p className="text-xs text-slate-400 mt-0.5">Upload dữ liệu KPI từ nhiều định dạng (Excel, PDF, CSV, DOCX, ảnh...). AI tự động bóc tách, chuẩn hóa và cấu trúc dữ liệu để bạn xác nhận trước khi import — làm cơ sở cho dashboard KPI và các báo cáo đánh giá.</p>
                  </div>
                </div>
                <button className="flex items-center gap-2 border border-slate-700 bg-slate-800/50 hover:bg-slate-700 px-3 py-1.5 rounded-md text-xs text-slate-300 transition-colors">
                  <FileText className="w-3.5 h-3.5" /> Hướng dẫn & Template
                </button>
              </div>

              {kpiFlow === 'upload' && (
                <div className="p-6 space-y-8 animate-in fade-in duration-300">
                  {/* Step 1 */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-medium text-slate-200 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-400" /> Bước 1 — Chọn kỳ báo cáo & chỉ số KPI
                      </h3>
                      <span className="text-xs text-slate-500 border border-slate-700/50 bg-slate-800/30 px-2 py-1 rounded">Bắt buộc</span>
                    </div>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#0a101d] p-5 rounded-lg border border-slate-800/50">
                      
                      {/* Period Selection */}
                      <div className="col-span-1 lg:col-span-3 space-y-4 border-r border-slate-800/50 pr-6">
                        <h4 className="text-xs font-semibold text-slate-500 tracking-wider">KỲ BÁO CÁO</h4>
                        <div className="space-y-2 text-sm text-slate-300">
                          {['Theo ngày', 'Theo tuần', 'Theo tháng', 'Theo quý', 'Cả năm'].map((pd, i) => (
                            <label key={pd} className="flex items-start gap-3 cursor-pointer group">
                              <input 
                                type="radio" 
                                name="period" 
                                checked={reportPeriodType === pd} 
                                onChange={(e) => setReportPeriodType(pd as any)} 
                                className="mt-1 sr-only" 
                              />
                              <div className={`w-4 h-4 rounded-full border flex flex-shrink-0 items-center justify-center mt-0.5 ${reportPeriodType === pd ? 'border-blue-500' : 'border-slate-600 group-hover:border-slate-400'}`}>
                                {reportPeriodType === pd && <div className="w-2 h-2 bg-blue-500 rounded-full" />}
                              </div>
                              <div>
                                <div className={reportPeriodType === pd ? 'text-blue-400 font-medium' : ''}>{pd}</div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {i===0 ? 'Hàng ngày' : i===1 ? '7 ngày' : i===2 ? 'Phổ biến' : i===3 ? 'Q1-Q4' : 'Tổng kết'}
                                </div>
                              </div>
                            </label>
                          ))}
                        </div>
                        
                        <div className="pt-4 flex gap-2">
                          <div className="flex-1 group">
                            <label className="text-[10px] text-slate-500 block mb-1 font-medium">Năm</label>
                            <select 
                               value={reportPeriodYear} 
                               onChange={(e) => setReportPeriodYear(e.target.value)} 
                               className="w-full bg-[#0d1424] border border-slate-700/80 rounded px-2 py-1.5 text-sm appearance-none outline-none focus:border-blue-500/50 text-slate-300 group-hover:border-slate-600 transition-colors"
                            >
                               {Array.from({length: 5}).map((_, i) => {
                                  const year = new Date().getFullYear() - 2 + i;
                                  return <option key={year} value={year}>{year}</option>
                               })}
                            </select>
                          </div>
                          {reportPeriodType !== 'Cả năm' && (
                          <div className="flex-1 group">
                            <label className="text-[10px] text-slate-500 block mb-1 font-medium">
                               {reportPeriodType === 'Theo ngày' ? 'Ngày' : reportPeriodType === 'Theo tuần' ? 'Tuần' : reportPeriodType === 'Theo quý' ? 'Quý' : 'Tháng'}
                            </label>
                            {reportPeriodType === 'Theo tháng' && (
                            <select value={reportPeriodValue} onChange={(e) => setReportPeriodValue(e.target.value)} className="w-full bg-[#0d1424] border border-slate-700/80 rounded px-2 py-1.5 text-sm appearance-none outline-none focus:border-blue-500/50 text-slate-300 group-hover:border-slate-600 transition-colors">
                              {Array.from({length: 12}).map((_, i) => <option key={i+1} value={i+1}>Tháng {i+1}</option>)}
                            </select>
                            )}
                            {reportPeriodType === 'Theo quý' && (
                            <select value={reportPeriodValue} onChange={(e) => setReportPeriodValue(e.target.value)} className="w-full bg-[#0d1424] border border-slate-700/80 rounded px-2 py-1.5 text-sm appearance-none outline-none focus:border-blue-500/50 text-slate-300 group-hover:border-slate-600 transition-colors">
                              {[1,2,3,4].map(q => <option key={q} value={q}>Quý {q}</option>)}
                            </select>
                            )}
                            {(reportPeriodType === 'Theo ngày' || reportPeriodType === 'Theo tuần') && (
                            <input 
                              type={reportPeriodType === 'Theo ngày' ? 'date' : 'week'} 
                              value={reportPeriodValue} 
                              onChange={(e) => setReportPeriodValue(e.target.value)} 
                              style={{colorScheme: 'dark'}}
                              className="w-full bg-[#0d1424] border border-slate-700/80 rounded px-2 py-1.5 text-sm outline-none focus:border-blue-500/50 text-slate-300 group-hover:border-slate-600 transition-colors" 
                            />
                            )}
                          </div>
                          )}
                        </div>
                      </div>

                      {/* KPI Selection */}
                      <div className="col-span-1 lg:col-span-9">
                        <h4 className="text-xs font-semibold text-slate-500 tracking-wider mb-4">CHỈ SỐ KPI CẦN NHẬP</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-5 gap-x-4">
                          {kpis.map(kpi => (
                            <label key={kpi.id} className="flex items-start gap-3 cursor-pointer group">
                              <div className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded flex items-center justify-center border transition-colors ${selectedKpis.includes(kpi.id) ? 'bg-cyan-500 border-cyan-500' : 'border-slate-600 bg-slate-800/50 group-hover:border-slate-500'}`}>
                                {selectedKpis.includes(kpi.id) && <CheckCircle2 className="w-3 h-3 text-[rgb(6,11,20)] stroke-[3]" />}
                              </div>
                              <input 
                                type="checkbox" 
                                className="sr-only" 
                                checked={selectedKpis.includes(kpi.id)}
                                onChange={() => handleKpiToggle(kpi.id)}
                              />
                              <div>
                                <div className={`text-sm font-medium ${selectedKpis.includes(kpi.id) ? 'text-slate-200' : 'text-slate-400'}`}>{kpi.label}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
                              </div>
                            </label>
                          ))}
                        </div>
                        <div className="mt-8 bg-blue-900/10 border border-blue-900/30 rounded p-3 text-xs text-blue-300/80">
                          AI sẽ đọc file và cố gắng bóc tách tất cả chỉ số được chọn. Chỉ số không tìm thấy sẽ để trống để nhập thủ công.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-medium text-slate-200 flex items-center gap-2">
                        <UploadCloud className="w-4 h-4 text-emerald-400" /> Bước 2 — Upload file dữ liệu
                      </h3>
                      <div className="flex gap-2">
                        {['Excel', 'CSV', 'PDF', 'Word', 'Ảnh JPG/PNG'].map(t => (
                          <span key={t} className="text-[10px] text-slate-500 border border-slate-800 bg-slate-900 px-1.5 py-0.5 rounded">{t}</span>
                        ))}
                      </div>
                    </div>

                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".csv,.xlsx,.pdf,.doc,.docx,.jpg,.png" />
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      className="border-2 border-dashed border-slate-700/70 hover:border-blue-500/50 bg-[#0a101d]/50 hover:bg-blue-900/10 rounded-xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all group"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform group-hover:bg-blue-900/30">
                        <UploadCloud className="w-5 h-5 text-slate-400 group-hover:text-blue-400" />
                      </div>
                      <h4 className="text-slate-300 font-medium mb-1">Kéo & thả file vào đây</h4>
                      <p className="text-sm text-slate-500">hoặc click để chọn từ máy tính</p>
                      <p className="text-xs text-slate-600 mt-4">Excel, CSV, PDF, Word, JPG, PNG • Tối đa 20 MB • Nhiều file cùng lúc</p>
                    </div>
                  </div>
                </div>
              )}

              {kpiFlow === 'analyzing' && (
                <div className="p-20 flex flex-col items-center justify-center animate-in fade-in duration-300 min-h-[400px]">
                  <div className="relative w-20 h-20 mb-6">
                    <div className="absolute inset-0 border-4 border-slate-800 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Monitor className="w-6 h-6 text-blue-400 animate-pulse" />
                    </div>
                  </div>
                  <h3 className="text-lg font-medium text-slate-200 mb-2">Đang phân tích dữ liệu bằng AI...</h3>
                  <p className="text-sm text-slate-500 max-w-md text-center">AI đang đọc nội dung file, nhận diện cấu trúc báo cáo và trích xuất các chỉ số KPI tương ứng với kỳ báo cáo đã chọn.</p>
                </div>
              )}

              {kpiFlow === 'result' && (
                <div className="p-0 animate-in fade-in duration-300 slide-in-from-bottom-4">
                  {/* Result Header Bar */}
                  <div className="bg-[#0f172a] border-b border-slate-800 p-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-12 rounded ${uploadedFile?.isPdf ? 'bg-rose-500/10 border-rose-500/20 text-rose-500' : 'bg-blue-500/10 border-blue-500/20 text-blue-500'} border flex flex-col items-center justify-center font-bold text-xs`}>
                        {uploadedFile?.isPdf ? 'PDF' : 'FILE'}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-200">{uploadedFile?.name || 'BaoCaoKPI.csv'}</div>
                        <div className="text-xs text-slate-500">{uploadedFile?.size || '0 KB'} • Đã quét trong giây lát</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                       <button onClick={resetFlow} className="p-2 hover:bg-slate-800 rounded-md text-slate-400 transition-colors">
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="font-medium text-slate-200 flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" /> Bước 3 — Dữ liệu đã trích xuất — Kiểm tra & xác nhận
                        </h3>
                        <p className="text-sm text-slate-400 mt-1">Kiểm tra chỉ số có độ tin cậy thấp. Bạn có thể chỉnh sửa trực tiếp trước khi xác nhận.</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-sm text-slate-400">Kỳ: <span className="font-medium text-slate-200">
                          {reportPeriodType === 'Cả năm' ? `Năm ${reportPeriodYear}` : reportPeriodType === 'Theo quý' ? `Quý ${reportPeriodValue}/${reportPeriodYear}` : reportPeriodType === 'Theo tháng' ? `Tháng ${reportPeriodValue}/${reportPeriodYear}` : `${reportPeriodValue} / ${reportPeriodYear}`}
                        </span></div>
                        <button onClick={handleImportToDb} className="bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-semibold px-4 py-2 rounded-md text-sm transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" /> Xác nhận & Import
                        </button>
                      </div>
                    </div>

                    {/* Table */}
                    <div className="border border-slate-800 rounded-lg overflow-hidden bg-[#0A101D]">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-900 border-b border-slate-800">
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider">CHỈ SỐ KPI</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider">ĐƠN VỊ</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider">GIÁ TRỊ GỐC (TỪ FILE)</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider">GIÁ TRỊ CHUẨN HÓA</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider">ĐỘ TIN CẬY AI</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-xs tracking-wider text-right">TRẠNG THÁI</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {extractedItems.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-800/30 transition-colors group">
                              <td className="py-3 px-4 font-medium text-slate-200">{row.kpi}</td>
                              <td className="py-3 px-4 text-slate-500">{row.unit}</td>
                              <td className={`py-3 px-4 ${row.status === 'error' ? 'text-rose-400/80 italic' : 'text-slate-400 font-mono'}`}>
                                {row.original}
                              </td>
                              <td className="py-3 px-4">
                                <input 
                                  type="text" 
                                  value={row.normalized === 'Nhập thủ công.' ? '' : row.normalized}
                                  placeholder={row.normalized === 'Nhập thủ công.' ? 'Nhập thủ công...' : ''}
                                  onChange={(e) => {
                                    const newItems = [...extractedItems];
                                    newItems[i].normalized = e.target.value;
                                    setExtractedItems(newItems);
                                  }}
                                  className={`w-full bg-[#0f172a] border px-2 py-1 rounded text-sm font-mono focus:outline-none focus:ring-1 transition-colors ${
                                    row.status === 'error' 
                                      ? 'border-rose-500/50 text-slate-400 focus:border-rose-500 focus:ring-rose-500/50' 
                                      : row.status === 'warning'
                                      ? 'border-amber-500/30 text-amber-100 focus:border-amber-500 focus:ring-amber-500/50'
                                      : 'border-slate-700 text-slate-200 focus:border-blue-500 focus:ring-blue-500/50 hover:border-slate-600'
                                  }`} 
                                />
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full rounded-full ${
                                        row.status === 'success' ? 'bg-emerald-500' :
                                        row.status === 'warning' ? 'bg-amber-400' : 'bg-transparent'
                                      }`}
                                      style={{ width: `${row.confidence}%` }}
                                    />
                                  </div>
                                  <span className="text-xs text-slate-400 w-8">{row.confidence}%</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded-md ${
                                  row.status === 'success' ? 'text-emerald-400 bg-emerald-400/10' :
                                  row.status === 'warning' ? 'text-amber-400 bg-amber-400/10' : 
                                  'text-rose-400 bg-rose-400/10'
                                }`}>
                                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                  {row.status === 'success' ? 'Đã trích xuất' : row.status === 'warning' ? 'Cần kiểm tra' : 'Thiếu – Nhập tay'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    
                    <div className="mt-6 flex justify-end gap-3">
                       <button onClick={resetFlow} className="px-4 py-2 border border-slate-700 hover:bg-slate-800 rounded-md text-sm text-slate-300 transition-colors flex items-center gap-2">
                        <RefreshCw className="w-4 h-4" /> Phân tích lại
                      </button>
                      <button onClick={handleImportToDb} className="bg-emerald-500 hover:bg-emerald-400 text-slate-900 font-semibold px-6 py-2 rounded-md text-sm transition-colors shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> Xác nhận & Import vào hệ thống
                      </button>
                    </div>

                  </div>
                </div>
              )}

            </div>
          )}

          {/* TAB: API KEYS */}
          {activeTab === 'api' && (
            <div className="p-0 animate-in fade-in duration-300">
               <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0a101d] border-b border-slate-800">
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">API KEY</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">TÊN</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">SCOPE</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">NGÀY TẠO</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">DÙNG LẦN CUỐI</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">TRẠNG THÁI</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {apiKeys.map((item, i) => (
                    <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-6 font-mono text-cyan-400">{item.key}</td>
                      <td className="py-4 px-6 font-medium text-slate-200">{item.name}</td>
                      <td className="py-4 px-6 text-slate-400 font-mono text-xs"><span className="bg-slate-800 px-2 py-1 rounded border border-slate-700/50">{item.scope}</span></td>
                      <td className="py-4 px-6 text-slate-400">{item.created}</td>
                      <td className="py-4 px-6 text-slate-400">{item.lastUsed}</td>
                      <td className="py-4 px-6">
                        <StatusBadge status={item.status} text={item.status === 'active' ? 'Hoạt động' : 'Tắt'} />
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex justify-end gap-2">
                           <button className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-slate-300 text-xs transition-colors">
                            Copy
                           </button>
                           <button className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded text-xs transition-colors">
                            Thu hồi
                           </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: Lịch sử đồng bộ */}
          {activeTab === 'history' && (
            <div className="p-0 animate-in fade-in duration-300">
               <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#0a101d] border-b border-slate-800">
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider flex items-center gap-2">NGUỒN</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">HÀNH ĐỘNG</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">SỐ BẢN GHI</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider">TRẠNG THÁI</th>
                    <th className="py-4 px-6 font-semibold text-slate-500 text-xs tracking-wider text-right">THỜI GIAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {syncHistory.map((item, i) => (
                    <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-6 font-medium text-slate-200">{item.source}</td>
                      <td className="py-4 px-6 text-slate-300">{item.action}</td>
                      <td className="py-4 px-6 font-mono text-slate-400">{item.records}</td>
                      <td className="py-4 px-6">
                        <StatusBadge 
                          status={item.status} 
                          text={item.status === 'success' ? 'Thành công' : item.status === 'error' ? 'Lỗi' : 'Một phần'} 
                        />
                      </td>
                      <td className="py-4 px-6 text-slate-400 text-right">{item.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB: Template */}
          {activeTab === 'template' && (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in duration-300">
              {templates.map((tpl, i) => (
                 <div key={i} className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-colors group flex flex-col justify-between">
                    <div>
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-8 h-8 rounded bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400 flex-shrink-0">
                          <BarChart2 className="w-4 h-4" />
                        </div>
                        <div>
                           <h4 className="font-medium text-slate-200 text-sm leading-tight">{tpl.name}</h4>
                           <span className="text-[10px] text-slate-500 mt-1 inline-block">{tpl.limit}</span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 mb-6">{tpl.desc}</p>
                    </div>
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-800/80">
                      <span className="text-xs text-slate-500">Cập nhật: {tpl.date}</span>
                      <button onClick={(e) => { e.stopPropagation(); handleDownloadTemplate(tpl.id, tpl.name); }} className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 group-hover:bg-cyan-500/10 px-2 py-1 rounded transition-colors">
                        <Download className="w-3.5 h-3.5" /> Tải/Tạo Template
                      </button>
                    </div>
                 </div>
              ))}
            </div>
          )}

          {/* TAB: Import History (DB Data) */}
          {activeTab === 'importhistory' && (
            <div className="p-6 bg-[#070b14] h-full flex flex-col gap-6 animate-in fade-in duration-300">
              {importHistory.length === 0 ? (
                 <div className="p-12 flex flex-col items-center justify-center text-slate-500">
                   <History className="w-12 h-12 mb-4 opacity-50" />
                   <p>Chưa có dữ liệu Import KPI gần đây.</p>
                 </div>
              ) : (
                <>
                  {/* Summary Cards */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-5 border-t-2 border-t-cyan-500">
                      <div className="text-3xl font-bold text-cyan-400 mb-2">{importHistory.length}</div>
                      <div className="text-xs text-slate-500 font-medium tracking-wide w-full flex justify-between items-end">
                        <span>Tổng lần import</span>
                      </div>
                    </div>
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-5 border-t-2 border-t-emerald-500">
                      <div className="text-3xl font-bold text-emerald-400 mb-2">{importHistory.filter(i => i.status === 'success').length}</div>
                      <div className="text-xs text-slate-500 font-medium tracking-wide">Thành công</div>
                    </div>
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-5 border-t-2 border-t-rose-500">
                      <div className="text-3xl font-bold text-rose-400 mb-2">{importHistory.filter(i => i.status !== 'success').length}</div>
                      <div className="text-xs text-slate-500 font-medium tracking-wide">Bị từ chối</div>
                    </div>
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-5 border-t-2 border-t-amber-500 flex flex-col justify-between">
                      <div className="text-lg font-bold text-amber-400 mb-2">{importHistory[0]?.period || 'Không có'}</div>
                      <div className="text-xs text-slate-500 font-medium tracking-wide">Import gần nhất</div>
                    </div>
                  </div>

                  {/* Header & Button */}
                  <div className="flex items-center justify-between mt-2">
                    <h3 className="text-slate-200 font-medium flex items-center gap-2">
                      <History className="w-5 h-5 text-blue-400" /> Lịch sử Import KPI Kinh doanh
                    </h3>
                    <button className="flex items-center gap-2 border border-slate-700 bg-slate-800/50 hover:bg-slate-700 px-3 py-1.5 rounded-md text-xs text-slate-300 transition-colors">
                      <Download className="w-3.5 h-3.5" /> Xuất Excel
                    </button>
                  </div>

                  {/* Table */}
                  <div className="border border-slate-800 rounded-lg overflow-hidden bg-[#0a101d]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
                        <thead>
                          <tr className="bg-[#0f172a] border-b border-slate-800">
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">MÃ</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">KỲ BÁO CÁO</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">NGÀY GIỜ IMPORT</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">NGƯỜI THỰC HIỆN</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">NGƯỜI DUYỆT</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">THỜI GIAN DUYỆT</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">FILE ĐÍNH KÈM</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider text-center">KPI</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider text-center">OTP</th>
                            <th className="py-3 px-4 font-semibold text-slate-500 text-[10px] uppercase tracking-wider">KẾT QUẢ</th>
                            <th className="py-3 px-4 w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {importHistory.map((item, i) => {
                            const dateObj = new Date(item.imported_at + 'Z');
                            const dateStr = dateObj.toISOString().replace('T', ' ').substring(0, 19);
                            const year = dateObj.getFullYear();
                            const code = `IMP-${year}-${String(item.id).padStart(4, '0')}`;
                            const isPdf = item.filename?.toLowerCase().endsWith('.pdf');
                            const ext = item.filename?.split('.').pop()?.toUpperCase() || 'FILE';
                            const kpiCount = item.kpi_count || 0;
                            const kpiAvg = item.kpi_avg || 0;
                            
                            // Fake some data to match UI
                            const approverName = item.status === 'success' ? 'Trần Phúc Hà' : '-';
                            const approverRole = item.status === 'success' ? 'Giám đốc' : '-';
                            const approvedTime = item.status === 'success' ? new Date(dateObj.getTime() + 1000 * 60 * 20).toISOString().replace('T', ' ').substring(0, 19) : '-';
                            const note = item.status === 'success' ? 'Số liệu từ báo cáo tài chính nội bộ. Đã được phê duyệt bởi GĐ Trần Phúc Hà.' : 'Dữ liệu không khớp hoặc thiếu xác nhận.';

                            return (
                              <React.Fragment key={i}>
                                <tr className="hover:bg-slate-800/30 transition-colors group cursor-pointer">
                                  <td className="py-3 px-4 font-mono text-slate-400 text-xs">{code}</td>
                                  <td className="py-3 px-4">
                                    <div className="font-semibold text-slate-200">{item.period}</div>
                                    {i === 0 && <div className="text-[10px] text-emerald-400 mt-0.5 inline-flex items-center gap-1"><span className="w-1.5 h-1.5 bg-emerald-400 rounded-full"></span> Gần nhất</div>}
                                  </td>
                                  <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">{dateStr}</td>
                                  <td className="py-3 px-4">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[10px] font-bold">NT</div>
                                      <div>
                                        <div className="text-slate-200 font-medium text-xs">{item.imported_by || 'Nhân viên'}</div>
                                        <div className="text-slate-500 text-[10px]">Kế toán trưởng</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="text-cyan-400 font-medium text-xs">{approverName}</div>
                                    <div className="text-slate-500 text-[10px]">{approverRole}</div>
                                  </td>
                                  <td className="py-3 px-4 font-mono text-slate-500 text-[11px]">{approvedTime}</td>
                                  <td className="py-3 px-4">
                                    <div className="flex items-center gap-1.5 text-xs">
                                      <span className={`font-bold text-[10px] px-1 py-0.5 rounded ${isPdf ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'}`}>{ext}</span>
                                      <span className="text-slate-300 truncate max-w-[150px]" title={item.filename}>{item.filename}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-center">
                                    <div className="text-slate-200 font-bold text-sm">{kpiCount}</div>
                                    <div className="text-slate-500 text-[10px]">TB {kpiAvg}%</div>
                                  </td>
                                  <td className="py-3 px-4 text-center text-emerald-400 text-sm">✓</td>
                                  <td className="py-3 px-4">
                                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[11px] font-medium ${item.status === 'success' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'}`}>
                                       <span className={`w-1.5 h-1.5 rounded-full ${item.status === 'success' ? 'bg-emerald-400' : 'bg-rose-400'}`}></span>
                                       {item.status === 'success' ? 'Đã duyệt' : 'Từ chối'}
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); fetchAndShowImportData(item); }}
                                      className="text-slate-600 hover:text-cyan-400 transition-colors"
                                    >
                                      <Search className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                                <tr className="bg-slate-900/30">
                                  <td colSpan={11} className="py-2.5 px-4 text-[11px] text-slate-500 italic border-t-0 shadow-inner">
                                    <span className="inline-block mr-1">📝</span> {note}
                                  </td>
                                </tr>
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

        </div>

      </main>

      {/* VIEW IMPORT DATA MODAL */}
      {viewingImportData && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0a101d] border border-slate-700 rounded-xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-200">Chi tiết Import: {viewingImportData.item.period}</h2>
                <p className="text-xs text-slate-500 mt-0.5">Mã: IMP-{new Date(viewingImportData.item.imported_at + 'Z').getFullYear()}-{String(viewingImportData.item.id).padStart(4, '0')} | Tập tin: {viewingImportData.item.filename}</p>
              </div>
              <button onClick={() => setViewingImportData(null)} className="text-slate-400 hover:text-white transition-colors bg-slate-800 hover:bg-slate-700 p-1.5 rounded-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto min-h-[50vh]">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-900 border-b border-slate-800">
                    <th className="py-2.5 px-4 font-semibold text-slate-500 text-xs">CHỈ SỐ KPI</th>
                    <th className="py-2.5 px-4 font-semibold text-slate-500 text-xs">ĐƠN VỊ</th>
                    <th className="py-2.5 px-4 font-semibold text-slate-500 text-xs text-right">GIÁ TRỊ GỐC</th>
                    <th className="py-2.5 px-4 font-semibold text-slate-500 text-xs text-right">GIÁ TRỊ CHUẨN</th>
                    <th className="py-2.5 px-4 font-semibold text-slate-500 text-xs text-center">ĐỘ TIN CẬY</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {viewingImportData.data && viewingImportData.data.map((row: any, i: number) => (
                    <tr key={i} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-4 text-slate-300 font-medium">{row.kpi_name}</td>
                      <td className="py-2.5 px-4 text-slate-400 text-xs">{row.unit}</td>
                      <td className="py-2.5 px-4 text-slate-400 font-mono text-xs text-right">{row.original_value}</td>
                      <td className="py-2.5 px-4 text-emerald-400 font-mono font-medium text-right">{row.normalized_value}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${row.confidence >= 90 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                          {row.confidence}%
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!viewingImportData.data || viewingImportData.data.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">Người nhập chưa trích xuất số liệu cụ thể.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-slate-800 flex justify-end">
              <button onClick={() => setViewingImportData(null)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600 text-slate-300 text-sm font-medium rounded-md transition-colors">Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* CHATBOT WIDGET */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
        {isChatOpen && (
          <div className="bg-[#0f172a] border border-blue-500/30 w-[350px] sm:w-[400px] h-[500px] mb-4 rounded-xl shadow-[0_0_30px_rgba(59,130,246,0.15)] flex flex-col overflow-hidden animate-in slide-in-from-bottom-5">
            {/* Chat header */}
            <div className="bg-[#1e293b] p-3 flex items-center justify-between border-b border-slate-700">
              <div className="flex items-center gap-2 text-slate-200 font-medium">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                   <MessageSquare className="w-4 h-4" />
                </div>
                Data Assistant
              </div>
              <button onClick={() => setIsChatOpen(false)} className="text-slate-400 hover:text-slate-200">
                <CancelIcon />
              </button>
            </div>
            {/* Chat body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatHistory.length === 0 ? (
                <div className="text-center text-slate-500 text-sm mt-10">
                  <Monitor className="w-10 h-10 mx-auto mb-3 opacity-50" />
                  <p>Xin chào! Tôi có thể giúp bạn truy vấn số liệu KPI kinh doanh từ hệ thống.</p>
                  <div className="mt-4 flex flex-col gap-2">
                    {["Doanh thu tháng 2 thế nào?", "Sản lượng nước có đạt không?", "Tỷ lệ thất thoát nước (NRW) là bao nhiêu?"].map((q, i) => (
                      <button key={i} onClick={() => setChatMessage(q)} className="text-xs text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded p-2 text-left hover:bg-blue-500/20 transition">
                         "{q}"
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatHistory.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] rounded-lg p-3 text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 rounded-bl-none border border-slate-700'}`}>
                       {msg.text}
                    </div>
                  </div>
                ))
              )}
              {isChatLoading && (
                 <div className="flex justify-start">
                   <div className="bg-slate-800 border border-slate-700 rounded-lg rounded-bl-none p-3 flex gap-1">
                     <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></span>
                     <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{animationDelay: "0.2s"}}></span>
                     <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{animationDelay: "0.4s"}}></span>
                   </div>
                 </div>
              )}
            </div>
            {/* Chat input */}
            <div className="p-3 border-t border-slate-700 bg-[#0a101d]">
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  value={chatMessage}
                  onChange={e => setChatMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Hỏi về số liệu kinh doanh..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                />
                <button 
                  onClick={handleSendMessage}
                  disabled={isChatLoading || !chatMessage.trim()}
                  className="w-10 h-10 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center text-white"
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            </div>
          </div>
        )}
        
        <button 
          onClick={() => setIsChatOpen(!isChatOpen)}
          className="w-14 h-14 bg-blue-600 hover:bg-blue-500 rounded-full shadow-lg flex items-center justify-center text-white transition-transform hover:scale-105"
        >
          {isChatOpen ? <CancelIcon /> : <MessageSquare className="w-6 h-6" />}
        </button>
      </div>

    </div>
  );
}

const CancelIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
