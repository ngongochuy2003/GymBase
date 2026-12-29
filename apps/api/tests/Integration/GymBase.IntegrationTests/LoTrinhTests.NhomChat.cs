using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>Nhóm chat của Lộ trình nhóm trên kênh mobile: <c>/api/v1/mob/tin-nhan</c>.</summary>
public sealed partial class LoTrinhTests
{
    private const string TinNhan = "/api/v1/mob/tin-nhan";

    private cuoc_tro_chuyen NhomCua(Guid loTrinhId) =>
        Bang<cuoc_tro_chuyen>().All().Single(c => c.lo_trinh_id == loTrinhId);

    private async Task<(HttpStatusCode Status, string? Code, JsonElement Json)> GuiNhom(Guid nguoi, Guid hoiThoaiId, string noiDung)
    {
        var response = await Client(nguoi).PostAsJsonAsync(
            $"{TinNhan}/gui",
            new { cuoc_tro_chuyen_id = hoiThoaiId, ma_tin_nhan_client = Guid.CreateVersion7(), noi_dung = noiDung });
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, json.TryGetProperty("code", out var code) ? code.GetString() : null, json);
    }

    private async Task<HttpStatusCode> XemHoiThoai(Guid nguoi, Guid hoiThoaiId) =>
        (await Client(nguoi).GetAsync($"{TinNhan}/hoi-thoai/{hoiThoaiId}")).StatusCode;

    private async Task<Guid[]> DanhSachHoiThoai(Guid nguoi) =>
        Ids(await Client(nguoi).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai"));

    private async Task<string[]> NoiDungLichSu(Guid nguoi, Guid hoiThoaiId) =>
        (await Client(nguoi).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai/{hoiThoaiId}/tin-nhan"))
        .EnumerateArray().Select(t => t.GetProperty("noi_dung").GetString()!).ToArray();

    [Fact]
    public async Task Lo_trinh_nhom_tu_co_nhom_chat_chi_co_pt_cho_den_khi_hoc_vien_nhan_loi()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);

        var nhom = NhomCua(id);
        Assert.Equal(LoaiCuocTroChuyen.nhom, nhom.loai_cuoc_tro_chuyen);
        Assert.Equal("Tăng 10 kg trong 3 tháng", nhom.ten_nhom);
        Assert.Equal([_pt], NguoiTrongNhom(nhom.Id));
        // Chưa trả lời lời mời thì chưa ở trong nhóm: không thấy trong danh sách, không xem, không nhắn được.
        Assert.Empty(await DanhSachHoiThoai(_hocVien));
        Assert.Equal(HttpStatusCode.Forbidden, await XemHoiThoai(_hocVien, nhom.Id));
        Assert.Equal(HttpStatusCode.Forbidden, (await GuiNhom(_hocVien, nhom.Id, "Xin chào")).Status);
        Assert.Equal([nhom.Id], await DanhSachHoiThoai(_pt));
    }

    private Guid[] NguoiTrongNhom(Guid hoiThoaiId) =>
        Lay<GymBase.TestDoubles.InMemoryThanhVienHoiThoaiStore>().GetByHoiThoai(hoiThoaiId)
            .Select(t => t.tai_khoan_id).OrderBy(i => i).ToArray();

    [Fact]
    public async Task Lo_trinh_don_khong_co_nhom_chat_cho_den_khi_moi_them_nguoi()
    {
        var id = await TaoId(_pt, _hocVien);
        Assert.Empty(Bang<cuoc_tro_chuyen>().All());
        await TraLoi(_hocVien, id, "tham-gia");
        Assert.Empty(Bang<cuoc_tro_chuyen>().All());

        var moi = await Client(_pt).PostAsJsonAsync($"{LoTrinh}/{id}/moi", new { hoc_vien_id = _hocVien2 });
        Assert.True(moi.IsSuccessStatusCode, await moi.Content.ReadAsStringAsync());

        // Thành nhóm thì có Nhóm chat, người đang tham gia vào luôn, người mới mời thì chưa.
        var nhom = NhomCua(id);
        Assert.Equal(new[] { _pt, _hocVien }.OrderBy(i => i).ToArray(), NguoiTrongNhom(nhom.Id));
    }

    [Fact]
    public async Task Lay_nhom_chat_theo_lo_trinh()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var duongDan = $"{TinNhan}/hoi-thoai/lo-trinh/{id}";

        var cuaPt = await Client(_pt).GetFromJsonAsync<JsonElement>(duongDan);

        Assert.Equal(NhomCua(id).Id, cuaPt.GetProperty("id").GetGuid());
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien).GetAsync(duongDan)).StatusCode);
    }

    [Fact]
    public async Task Cai_dat_thong_bao_doi_va_doc_lai()
    {
        const string duongDan = "/api/v1/mob/thong-bao/cai-dat";

        var doi = await Client(_hocVien).PutAsJsonAsync($"{duongDan}/danh_gia", new { bat = false });
        var sai = await Client(_hocVien).PutAsJsonAsync($"{duongDan}/khong_co", new { bat = false });
        var thieu = await Client(_hocVien).PutAsJsonAsync($"{duongDan}/danh_gia", new { });

        Assert.Equal(HttpStatusCode.NoContent, doi.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, sai.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, thieu.StatusCode);
        var caiDat = await Client(_hocVien).GetFromJsonAsync<JsonElement>(duongDan);
        var danhGia = caiDat.EnumerateArray().Single(c => c.GetProperty("loai_thong_bao").GetString() == "danh_gia");
        Assert.False(danhGia.GetProperty("bat").GetBoolean());
    }

    [Fact]
    public async Task Nhan_loi_thi_vao_nhom_va_chi_thay_tin_tu_luc_vao()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        Assert.Equal(HttpStatusCode.OK, (await GuiNhom(_pt, nhom.Id, "Tin trước khi Mai Anh vào")).Status);
        await TraLoi(_hocVien2, id, "tham-gia");
        Assert.Equal(HttpStatusCode.OK, (await GuiNhom(_pt, nhom.Id, "Chào mừng cả nhóm")).Status);

        Assert.Equal(["Tin trước khi Mai Anh vào", "Chào mừng cả nhóm"], await NoiDungLichSu(_hocVien, nhom.Id));
        Assert.Equal(["Chào mừng cả nhóm"], await NoiDungLichSu(_hocVien2, nhom.Id));
        var taiBu = await Client(_hocVien2).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai/{nhom.Id}/thay-doi?sau=0");
        Assert.Equal(1, taiBu.GetProperty("tin_nhan").GetArrayLength());
        var danhSach = await Client(_hocVien2).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai");
        var the = danhSach[0];
        Assert.Equal("Chào mừng cả nhóm", the.GetProperty("tin_nhan_cuoi").GetString());
        Assert.Equal(1, the.GetProperty("so_chua_doc").GetInt32());
        Assert.Equal("nhom", the.GetProperty("loai_cuoc_tro_chuyen").GetString());
        Assert.Equal(3, the.GetProperty("so_thanh_vien").GetInt32());
        Assert.Equal("Tăng 10 kg trong 3 tháng", the.GetProperty("ten_nhom").GetString());
        Assert.Equal(JsonValueKind.Null, the.GetProperty("doi_phuong_id").ValueKind);
        Assert.False(the.GetProperty("chi_doc").GetBoolean());
    }

    [Fact]
    public async Task Hoc_vien_moi_vao_ma_nhom_chua_co_tin_nao_thi_khong_co_tin_cuoi_va_chua_doc()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        await GuiNhom(_pt, nhom.Id, "Tin cũ");
        await TraLoi(_hocVien2, id, "tham-gia");

        var the = (await Client(_hocVien2).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai"))[0];

        Assert.Equal(JsonValueKind.Null, the.GetProperty("tin_nhan_cuoi").ValueKind);
        Assert.Equal(0, the.GetProperty("so_chua_doc").GetInt32());
    }

    [Fact]
    public async Task Bi_cham_dut_vi_chan_pt_thi_mat_quyen_xem_nhan_va_khong_nhan_push()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        await TraLoi(_hocVien2, id, "tham-gia");
        await GuiNhom(_pt, nhom.Id, "Trước khi chặn");
        var truocChan = Bang<thong_bao>().All().Count(t => t.tai_khoan_id == _hocVien && t.loai_thong_bao == LoaiThongBao.tin_nhan);
        Assert.Equal(1, truocChan);

        var chan = await Client(_hocVien).PostAsync($"/api/v1/mob/ket-noi/chan/{_pt}", null);
        Assert.True(chan.IsSuccessStatusCode, await chan.Content.ReadAsStringAsync());
        await GuiNhom(_hocVien2, nhom.Id, "Sau khi chặn");

        Assert.Empty(await DanhSachHoiThoai(_hocVien));
        Assert.Equal(HttpStatusCode.Forbidden, await XemHoiThoai(_hocVien, nhom.Id));
        Assert.Equal(HttpStatusCode.Forbidden, (await GuiNhom(_hocVien, nhom.Id, "Còn nhắn được không")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien).GetAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/tin-nhan")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien).GetAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/thay-doi")).StatusCode);
        // Push của tin trước khi chặn bị hủy, tin sau khi chặn không tạo dòng push cho người đã rời.
        var push = Bang<thong_bao>().All().Where(t => t.tai_khoan_id == _hocVien && t.loai_thong_bao == LoaiThongBao.tin_nhan).ToArray();
        Assert.All(push, t => Assert.Equal(TrangThaiGui.huy, t.trang_thai_gui));
        Assert.Single(push);
        // Người còn lại vẫn nhắn và thấy tin bình thường.
        Assert.Equal(["Trước khi chặn", "Sau khi chặn"], await NoiDungLichSu(_hocVien2, nhom.Id));
        Assert.DoesNotContain(_hocVien, NguoiTrongNhom(nhom.Id));
    }

    [Fact]
    public async Task Pt_chan_hoc_vien_thi_hoc_vien_cung_roi_nhom()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");

        await Client(_pt).PostAsync($"/api/v1/mob/ket-noi/chan/{_hocVien}", null);

        Assert.Equal(HttpStatusCode.Forbidden, await XemHoiThoai(_hocVien, nhom.Id));
        Assert.Equal(HttpStatusCode.OK, await XemHoiThoai(_pt, nhom.Id));
    }

    [Fact]
    public async Task Lo_trinh_dong_thi_nhom_chat_chi_doc_nguoi_ket_thuc_van_xem_duoc()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        var tin = (await GuiNhom(_pt, nhom.Id, "Tin cuối")).Json.GetProperty("id").GetGuid();
        await Dong(_pt, id);

        foreach (var nguoi in new[] { _pt, _hocVien })
        {
            var guiThu = await GuiNhom(nguoi, nhom.Id, "Còn gửi được không");
            Assert.Equal((HttpStatusCode.UnprocessableEntity, "GROUP_CHAT_READ_ONLY"), (guiThu.Status, guiThu.Code));
        }

        var thuHoi = await Client(_pt).PostAsync($"{TinNhan}/{tin}/thu-hoi", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, thuHoi.StatusCode);
        Assert.Equal(["Tin cuối"], await NoiDungLichSu(_hocVien, nhom.Id));
        var the = (await Client(_hocVien).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai"))[0];
        Assert.True(the.GetProperty("chi_doc").GetBoolean());
        // Vẫn đánh dấu đã xem và tắt chuông được.
        Assert.Equal(HttpStatusCode.NoContent, (await Client(_hocVien).PostAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/da-doc", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await Client(_hocVien).PostAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/tat-thong-bao", null)).StatusCode);
    }

    [Fact]
    public async Task Hai_hoc_vien_chan_nhau_van_o_chung_nhom_va_thay_tin_cua_nhau()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        // Hai học viên chặn nhau (không liên quan tới PT) không ảnh hưởng lộ trình nên dựng thẳng bản ghi chặn.
        Lay<GymBase.TestDoubles.InMemoryChanTaiKhoanStore>().Add(_hocVien, _hocVien2, DateTime.UtcNow);
        await TraLoi(_hocVien2, id, "tham-gia");

        Assert.Equal(HttpStatusCode.OK, (await GuiNhom(_hocVien, nhom.Id, "Chào Mai Anh")).Status);
        Assert.Equal(HttpStatusCode.OK, (await GuiNhom(_hocVien2, nhom.Id, "Chào Quân")).Status);

        Assert.Equal(["Chào Mai Anh", "Chào Quân"], await NoiDungLichSu(_hocVien2, nhom.Id));
        Assert.Equal(["Chào Mai Anh", "Chào Quân"], await NoiDungLichSu(_hocVien, nhom.Id));
    }

    [Fact]
    public async Task Thay_ai_da_xem_trong_nhom()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        await TraLoi(_hocVien2, id, "tham-gia");
        await GuiNhom(_pt, nhom.Id, "Nhớ ăn sáng");

        await Client(_hocVien).PostAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/da-doc", null);
        var thanhVien = await Client(_pt).GetFromJsonAsync<JsonElement>($"{TinNhan}/hoi-thoai/{nhom.Id}/thanh-vien");

        Assert.Equal(3, thanhVien.GetArrayLength());
        Assert.True(thanhVien[0].GetProperty("la_pt").GetBoolean());
        Assert.True(thanhVien[0].GetProperty("la_toi").GetBoolean());
        var theoTen = thanhVien.EnumerateArray().ToDictionary(t => t.GetProperty("ten_hien_thi").GetString()!);
        Assert.NotEqual(JsonValueKind.Null, theoTen["Minh Quân"].GetProperty("ngay_doc_den").ValueKind);
        Assert.Equal(JsonValueKind.Null, theoTen["Mai Anh"].GetProperty("ngay_doc_den").ValueKind);
        // Người ngoài nhóm không xem được danh sách.
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(Guid.CreateVersion7()).GetAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/thanh-vien")).StatusCode);
    }

    [Fact]
    public async Task Tat_chuong_tung_nhom_thi_khong_co_push_cho_nguoi_do()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);
        await TraLoi(_hocVien, id, "tham-gia");
        await TraLoi(_hocVien2, id, "tham-gia");
        await Client(_hocVien).PostAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/tat-thong-bao", null);

        await GuiNhom(_pt, nhom.Id, "Họp nhóm tối nay");

        Assert.DoesNotContain(Bang<thong_bao>().All(), t => t.tai_khoan_id == _hocVien && t.loai_thong_bao == LoaiThongBao.tin_nhan);
        var push = Bang<thong_bao>().All().Single(t => t.tai_khoan_id == _hocVien2 && t.loai_thong_bao == LoaiThongBao.tin_nhan);
        Assert.Equal("Trần Đức Anh · Tăng 10 kg trong 3 tháng", push.tieu_de);
        Assert.Equal("Họp nhóm tối nay", push.noi_dung);
        // Người gửi không tự nhận push.
        Assert.DoesNotContain(Bang<thong_bao>().All(), t => t.tai_khoan_id == _pt && t.loai_thong_bao == LoaiThongBao.tin_nhan);
    }

    [Fact]
    public async Task Nhom_chat_khong_co_tin_nhan_cho_de_chap_nhan()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        var nhom = NhomCua(id);

        var chapNhan = await Client(_pt).PostAsync($"{TinNhan}/hoi-thoai/{nhom.Id}/chap-nhan", null);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, chapNhan.StatusCode);
    }

    [Fact]
    public async Task Lo_trinh_nhom_toi_da_49_hoc_vien()
    {
        var namMuoi = Enumerable.Range(0, 50).Select(_ => Guid.CreateVersion7()).ToArray();
        var bonChin = namMuoi.Take(49).ToArray();

        Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await ThuTao(_pt, Body(namMuoi)));
        // 49 người đã qua kiểm số lượng, dừng ở bước kiểm bạn bè.
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_NOT_FRIEND"), await ThuTao(_pt, Body(bonChin)));
    }
}
