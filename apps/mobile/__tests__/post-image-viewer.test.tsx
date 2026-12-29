import { fireEvent, render, screen } from '@testing-library/react-native';
import { PostImageViewer } from '@/features/feed';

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
    expect(initialStyle.transform).toEqual([{ scale: 1 }]);

    // Bấm Zoom In
    await fireEvent.press(zoomInBtn);
    const zoomedStyle = Object.assign(
      {},
      ...[transformContainer.props.style].flat().filter(Boolean),
    );
    expect(zoomedStyle.transform).toEqual([{ scale: 1.5 }]);

    // Bấm Zoom Out
    const zoomOutBtn = screen.getByTestId('post-image-viewer-zoom-out');
    await fireEvent.press(zoomOutBtn);
    const resetStyle = Object.assign(
      {},
      ...[transformContainer.props.style].flat().filter(Boolean),
    );
    expect(resetStyle.transform).toEqual([{ scale: 1 }]);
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
    expect(screen.getByText('Lưu ảnh')).toBeTruthy();
    expect(screen.queryByText('Sao chép ảnh')).toBeNull();
    expect(screen.getByText('Chia sẻ')).toBeTruthy();
    expect(screen.getByText('Báo cáo ảnh')).toBeTruthy();
    expect(screen.queryByText('Bật thông báo')).toBeNull();
    expect(screen.getByText('Hủy')).toBeTruthy();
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
