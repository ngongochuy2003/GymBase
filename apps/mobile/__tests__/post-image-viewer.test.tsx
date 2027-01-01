import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Ionicons } from '@expo/vector-icons';
import { Share } from 'react-native';
import { PostImageViewer } from '@/features/feed';

/** Vuốt ngang `dx` trên trình xem; trả false nếu trình xem không nhận cử chỉ. */
async function vuot(dx: number): Promise<boolean> {
  const { props } = screen.getByTestId('post-image-viewer-container');
  const suKien = (x: number, truoc: number, t: number) => ({
    nativeEvent: { touches: [{}] },
    touchHistory: {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: t,
      touchBank: [
        {
          touchActive: true,
          startPageX: 0,
          startPageY: 0,
          startTimeStamp: 0,
          currentPageX: x,
          currentPageY: 0,
          currentTimeStamp: t,
          previousPageX: truoc,
          previousPageY: 0,
          previousTimeStamp: t - 1,
        },
      ],
    },
  });
  const di = suKien(dx, 0, 10);
  props.onStartShouldSetResponderCapture(suKien(0, 0, 1));
  props.onMoveShouldSetResponderCapture(di);
  if (!props.onMoveShouldSetResponder(di)) return false;
  await act(async () => {
    props.onResponderGrant(di);
    props.onResponderMove(suKien(dx * 2, dx, 20));
    props.onResponderRelease(suKien(dx * 2, dx, 30));
  });
  return true;
}

describe('PostImageViewer Fullscreen Lightbox & Gestures', () => {
  const sampleImages = [
    'https://cdn.gymbase.vn/img1.webp',
    'https://cdn.gymbase.vn/img2.webp',
    'https://cdn.gymbase.vn/img3.webp',
  ];

  it('không render khi visible = false', async () => {
    await render(<PostImageViewer visible={false} images={sampleImages} onClose={jest.fn()} />);

    expect(screen.queryByTestId('post-image-viewer-container')).toBeNull();
  });

  it('hiển thị đúng số trang và ảnh ban đầu khi visible = true', async () => {
    await render(
      <PostImageViewer visible={true} images={sampleImages} initialIndex={0} onClose={jest.fn()} />,
    );

    expect(screen.getByTestId('post-image-viewer-container')).toBeTruthy();
    expect(screen.getByTestId('post-image-viewer-counter').props.children).toBe('1 / 3');
  });

  it('chụm hai ngón thì phóng ảnh, sang ảnh khác thì về cỡ gốc; một ngón vẫn để chạm và vuốt', async () => {
    await render(
      <PostImageViewer visible={true} images={sampleImages} initialIndex={0} onClose={jest.fn()} />,
    );
    const { props } = screen.getByTestId('post-image-viewer-gesture');
    const suKien = (cach: number[], luc: number) => ({
      nativeEvent: { touches: cach.map((x) => ({ pageX: x, pageY: 0 })), timestamp: luc },
      touchHistory: {
        numberActiveTouches: cach.length,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: luc,
        touchBank: cach.map((x) => ({
          touchActive: true,
          startPageX: x,
          startPageY: 0,
          startTimeStamp: 0,
          currentPageX: x,
          currentPageY: 0,
          currentTimeStamp: luc,
          previousPageX: x,
          previousPageY: 0,
          previousTimeStamp: luc - 1,
        })),
      },
    });
    const tiLe = () =>
      Object.assign(
        {},
        ...[screen.getByTestId('post-image-viewer-transform').props.style].flat().filter(Boolean),
      ).transform;

    expect(props.onStartShouldSetResponderCapture(suKien([100], 1))).toBe(false);
    expect(props.onStartShouldSetResponder(suKien([100], 1))).toBe(false);
    expect(props.onStartShouldSetResponderCapture(suKien([100, 200], 2))).toBe(true);
    await act(async () => {
      props.onResponderGrant(suKien([100, 200], 2));
      props.onResponderMove(suKien([100, 200], 3));
      props.onResponderMove(suKien([50, 250], 4));
      props.onResponderRelease(suKien([], 5));
    });
    expect(tiLe()).toContainEqual({ scale: 2 });
    // Đang phóng thì vuốt để xem phần khác, không chuyển ảnh.
    expect(await vuot(-60)).toBe(false);

    await fireEvent.press(screen.getByTestId('post-image-viewer-next'));
    expect(tiLe()).toContainEqual({ scale: 1 });
    expect(await vuot(-60)).toBe(true);
  });

  it('nhấn nút phóng to / thu nhỏ thay đổi tỷ lệ zoom', async () => {
    await render(
      <PostImageViewer visible={true} images={sampleImages} initialIndex={0} onClose={jest.fn()} />,
    );

    const zoomInBtn = screen.getByTestId('post-image-viewer-zoom-in');
    const transformContainer = screen.getByTestId('post-image-viewer-transform');

    // Mặc định scale = 1
    const initialStyle = Object.assign(
      {},
      ...[transformContainer.props.style].flat().filter(Boolean),
    );
    expect(initialStyle.transform).toContainEqual({ scale: 1 });

    // Bấm Zoom In
    await fireEvent.press(zoomInBtn);
    const zoomedStyle = Object.assign(
      {},
      ...[transformContainer.props.style].flat().filter(Boolean),
    );
    expect(zoomedStyle.transform).toContainEqual({ scale: 1.5 });

    // Bấm Zoom Out
    const zoomOutBtn = screen.getByTestId('post-image-viewer-zoom-out');
    await fireEvent.press(zoomOutBtn);
    const resetStyle = Object.assign(
      {},
      ...[transformContainer.props.style].flat().filter(Boolean),
    );
    expect(resetStyle.transform).toContainEqual({ scale: 1 });
  });

  it('vuốt/chuyển sang phải (Next): chuyển sang ảnh kế tiếp; nếu hết ảnh -> thoát về bài viết', async () => {
    const onCloseMock = jest.fn();
    await render(
      <PostImageViewer
        visible={true}
        images={sampleImages}
        initialIndex={1}
        onClose={onCloseMock}
      />,
    );

    const counter = screen.getByTestId('post-image-viewer-counter');
    expect(counter.props.children).toBe('2 / 3');

    // Chuyển sang ảnh 3
    const nextBtn = screen.getByTestId('post-image-viewer-next');
    await fireEvent.press(nextBtn);
    expect(counter.props.children).toBe('3 / 3');

    // Đang ở ảnh cuối cùng (3 / 3), tiếp tục vuốt sang ảnh kế tiếp -> thoát xem ảnh
    await fireEvent.press(nextBtn);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('ở ảnh đầu tiên (1 / 3), vuốt lùi về trước (Prev) -> thoát về xem bài viết', async () => {
    const onCloseMock = jest.fn();
    await render(
      <PostImageViewer
        visible={true}
        images={sampleImages}
        initialIndex={0}
        onClose={onCloseMock}
      />,
    );

    const prevBtn = screen.getByTestId('post-image-viewer-prev');
    // Ở ảnh đầu tiên bấm prev -> thoát về bài viết
    await fireEvent.press(prevBtn);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('nhấn nút đóng (X): gọi onClose ngay lập tức', async () => {
    const onCloseMock = jest.fn();
    await render(
      <PostImageViewer
        visible={true}
        images={sampleImages}
        initialIndex={0}
        onClose={onCloseMock}
      />,
    );

    const closeBtn = screen.getByTestId('post-image-viewer-close');
    await fireEvent.press(closeBtn);
    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it('chạm 1 lần vào ảnh sẽ ẩn overlay (header, nội dung, action), chạm lại sẽ hiện lại', async () => {
    await render(
      <PostImageViewer
        visible={true}
        images={sampleImages}
        initialIndex={0}
        onClose={jest.fn()}
        post={{
          id: 'p1',
          author: { name: 'Minh Lê' },
          timeLabel: '6 phút',
          content: 'Nội dung bài viết mẫu',
        }}
        likeCount={4}
        commentCount={1}
      />,
    );

    expect(screen.getByTestId('post-image-viewer-bottom-overlay').props.pointerEvents).toBe(
      'box-none',
    );
    expect(screen.getByText('Nội dung bài viết mẫu')).toBeTruthy();

    // Chạm lần 1 -> fade ẩn overlay (pointerEvents = none)
    await fireEvent.press(screen.getByTestId('post-image-viewer-tap-toggle'));
    expect(
      screen.getByTestId('post-image-viewer-bottom-overlay', { includeHiddenElements: true }).props
        .pointerEvents,
    ).toBe('none');
    expect(
      screen.getByTestId('post-image-viewer-top-overlay', { includeHiddenElements: true }).props
        .pointerEvents,
    ).toBe('none');

    // Chạm lần 2 -> fade hiện lại overlay
    await fireEvent.press(screen.getByTestId('post-image-viewer-tap-toggle'));
    expect(screen.getByTestId('post-image-viewer-bottom-overlay').props.pointerEvents).toBe(
      'box-none',
    );
    expect(screen.getByTestId('post-image-viewer-top-overlay').props.pointerEvents).toBe(
      'box-none',
    );
  });

  it('bấm dấu 3 chấm khi xem ảnh mở popup lựa chọn như thiết kế', async () => {
    await render(
      <PostImageViewer
        visible={true}
        images={sampleImages}
        initialIndex={0}
        onClose={jest.fn()}
        onToggleSave={jest.fn()}
        onReport={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByTestId('post-image-viewer-more'));
    // Mục này lưu bài viết, không tải ảnh về máy.
    expect(screen.getByText('Lưu bài viết')).toBeTruthy();
    expect(screen.queryByText('Lưu ảnh')).toBeNull();
    expect(screen.queryByText('Sao chép ảnh')).toBeNull();
    expect(screen.getByText('Chia sẻ')).toBeTruthy();
    expect(screen.getByText('Báo cáo ảnh')).toBeTruthy();
    expect(screen.queryByText('Bật thông báo')).toBeNull();
    expect(screen.getByText('Hủy')).toBeTruthy();
  });

  it('bài lẫn ảnh và video: vuốt qua lại được khi đang ở video, không thoát', async () => {
    const onClose = jest.fn();
    await render(
      <PostImageViewer
        visible
        images={['https://cdn.test/a.jpg', 'https://cdn.test/b.mp4', 'https://cdn.test/c.jpg']}
        initialIndex={1}
        onClose={onClose}
      />,
    );
    expect(screen.getByTestId('post-video-viewer-container')).toBeTruthy();

    expect(await vuot(80)).toBe(true);
    expect(screen.getByTestId('post-image-viewer-counter').props.children).toBe('1 / 3');
    await vuot(-80);
    expect(screen.getByTestId('post-video-viewer-container')).toBeTruthy();
    await vuot(-80);
    expect(screen.getByTestId('post-image-viewer-counter').props.children).toBe('3 / 3');
    expect(onClose).not.toHaveBeenCalled();
  });

  const baiMau = {
    id: 'p1',
    author: { name: 'Minh Lê' },
    timeLabel: '6 phút',
    content: 'Nội dung mẫu',
  };

  it('lưu bài thì báo kết quả ngay trong trình xem', async () => {
    await render(
      <PostImageViewer
        visible
        images={sampleImages}
        onClose={jest.fn()}
        post={baiMau}
        onToggleSave={async () => 'Đã lưu bài viết'}
      />,
    );
    await fireEvent.press(screen.getByTestId('post-image-viewer-save'));

    await waitFor(() => expect(screen.getByText('Đã lưu bài viết')).toBeTruthy());
  });

  it('chia sẻ kèm liên kết của bài', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(
      <PostImageViewer visible images={sampleImages} onClose={jest.fn()} post={baiMau} />,
    );
    await fireEvent.press(screen.getByTestId('post-image-viewer-share'));

    const { message } = share.mock.calls[0]![0] as { message: string };
    expect(message).toContain('Minh Lê: Nội dung mẫu');
    expect(message).toMatch(/post-detail\?postId=p1/);
    share.mockRestore();
  });

  it.each([
    ['nguoi_theo_doi', 'people-outline'],
    ['cong_khai', 'globe-outline'],
  ])('quyền xem %s hiện icon %s', async (visibility, icon) => {
    await render(
      <PostImageViewer
        visible
        images={sampleImages}
        onClose={jest.fn()}
        post={{ ...baiMau, visibility }}
      />,
    );
    const mong = Ionicons.glyphMap[icon as keyof typeof Ionicons.glyphMap];
    expect(screen.getByTestId('post-image-viewer-visibility')).toHaveTextContent(
      typeof mong === 'number' ? String.fromCodePoint(mong) : mong,
    );
  });

  it('xem chi tiết video: dừng video hiện tua ±5s, phóng to ẩn hết action, dấu 3 chấm mở menu', async () => {
    await render(
      <PostImageViewer
        visible={true}
        images={['https://cdn.gymbase.vn/clip.mp4']}
        initialIndex={0}
        onClose={jest.fn()}
        onToggleSave={jest.fn()}
        onReport={jest.fn()}
        post={{
          id: 'v1',
          author: { name: 'Aganov' },
          timeLabel: '2 phút',
          content: 'Full AP Karthus',
        }}
        likeCount={1300}
        commentCount={19}
        shareCount={2}
      />,
    );

    expect(screen.getByTestId('post-video-viewer-container')).toBeTruthy();
    expect(screen.getByTestId('post-video-viewer-chrome').props.pointerEvents).toBe('box-none');
    expect(screen.getByText('2')).toBeTruthy();
    // Khi đang phát: ẩn thanh thời gian + loa + mở rộng và cụm nút giữa
    expect(
      screen.getByTestId('post-video-viewer-paused-bar', { includeHiddenElements: true }).props
        .pointerEvents,
    ).toBe('none');
    expect(
      screen.getByTestId('post-video-viewer-center-controls', { includeHiddenElements: true }).props
        .pointerEvents,
    ).toBe('none');

    // Chạm dừng video -> hiện tua ngược 5s, phát, tua tiếp 5s và thanh thời gian + loa + mở rộng
    await fireEvent.press(screen.getByTestId('post-video-viewer-tap'));
    expect(screen.getByTestId('post-video-viewer-center-controls').props.pointerEvents).toBe(
      'box-none',
    );
    expect(screen.getByTestId('post-video-viewer-paused-bar').props.pointerEvents).toBe('box-none');
    expect(screen.getByTestId('post-video-viewer-chrome').props.pointerEvents).toBe('box-none');
    expect(screen.getByTestId('post-video-viewer-rewind-5')).toBeTruthy();
    expect(screen.getByTestId('post-video-viewer-forward-5')).toBeTruthy();

    // Bấm phóng to -> fade ẩn hết action khác, hiện nút thu nhỏ
    await fireEvent.press(screen.getByTestId('post-video-viewer-expand'));
    expect(
      screen.getByTestId('post-video-viewer-chrome', { includeHiddenElements: true }).props
        .pointerEvents,
    ).toBe('none');
    expect(screen.getByTestId('post-video-viewer-collapse')).toBeTruthy();

    // Bấm thu nhỏ -> fade hiện lại các action
    await fireEvent.press(screen.getByTestId('post-video-viewer-collapse'));
    expect(screen.getByTestId('post-video-viewer-chrome').props.pointerEvents).toBe('box-none');

    // Bấm dấu 3 chấm -> hiện menu lựa chọn
    await fireEvent.press(screen.getByTestId('post-video-viewer-more'));
    // Không truyền việc cho "Không quan tâm" thì không hiện mục đó.
    expect(screen.queryByText('Không quan tâm')).toBeNull();
    expect(screen.getByText('Lưu thước phim')).toBeTruthy();
    expect(screen.queryByText('Kiểm soát hoạt động phát lại')).toBeNull();
    expect(screen.getByText('Báo cáo thước phim')).toBeTruthy();
    expect(screen.getByText('Lựa chọn khác')).toBeTruthy();
  });
});

it('câu báo nằm trên lớp phủ và phía trên thanh đáy (TC-065)', async () => {
  await render(
    <PostImageViewer
      visible
      images={['https://cdn.gymbase.vn/img1.webp']}
      onClose={jest.fn()}
      onToggleSave={async () => 'Đã lưu bài viết'}
    />,
  );
  await fireEvent(screen.getByTestId('post-image-viewer-bottom-overlay'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 150 } },
  });
  await fireEvent.press(screen.getByTestId('post-image-viewer-save'));

  expect(await screen.findByText('Đã lưu bài viết')).toBeTruthy();
  const khung = screen.getByTestId('post-image-viewer-toast');
  expect(khung.props.className).toContain('z-40');
  expect(khung.props.style).toEqual({ bottom: 150 });
});
