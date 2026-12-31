package com.leadmagnet.crm.template;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.leadmagnet.crm.common.ApiException;
import com.leadmagnet.crm.template.DetectedField.Option;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HtmlAnalyzerTest {

	private static HtmlAnalysis analyzeForm(String inputs) {
		return HtmlAnalyzer.analyze("<form>" + inputs + "<button>신청</button></form>");
	}

	@Test
	@DisplayName("입력칸의 이름, 종류, 필수 여부를 순서대로 찾음")
	void findsFields() {
		List<DetectedField> fields = analyzeForm("""
				<label for="e">이메일 주소</label><input id="e" type="email" name="email" required>
				<label>이름 <input name="name"></label>
				<input type="tel" name="contact" placeholder="연락처">
				<textarea name="memo" aria-label="남길 말"></textarea>
				<input name="nickname">
				""").fields();

		assertThat(fields).containsExactly(
				new DetectedField("email", "이메일 주소", FieldKind.EMAIL, "email", List.of(), true),
				new DetectedField("name", "이름", FieldKind.NAME, "text", List.of(), false),
				new DetectedField("contact", "연락처", FieldKind.PHONE, "tel", List.of(), false),
				new DetectedField("memo", "남길 말", FieldKind.ETC, "textarea", List.of(), false),
				new DetectedField("nickname", "nickname", FieldKind.ETC, "text", List.of(), false));
	}

	@Test
	@DisplayName("선택 상자와 라디오, 체크박스의 선택지를 찾음")
	void findsOptions() {
		List<DetectedField> fields = analyzeForm("""
				<label>직업 <select name="job"><option value="">선택</option><option value="d">디자이너</option><option>학생</option></select></label>
				<fieldset><legend>성별</legend>
				<label><input type="radio" name="gender" value="f" required>여성</label>
				<label><input type="radio" name="gender" value="m">남성</label></fieldset>
				<label><input type="checkbox" name="news">소식 받기</label>
				""").fields();

		assertThat(fields).containsExactly(
				new DetectedField("job", "직업", FieldKind.ETC, "select",
						List.of(new Option("d", "디자이너"), new Option("학생", "학생")), false),
				new DetectedField("gender", "성별", FieldKind.ETC, "radio",
						List.of(new Option("f", "여성"), new Option("m", "남성")), true),
				new DetectedField("news", "소식 받기", FieldKind.ETC, "checkbox", List.of(new Option("on", "소식 받기")),
						false));
	}

	@Test
	@DisplayName("이름에 붙은 필수와 선택 표시는 빼고, 선택지가 없는 드롭다운은 안내")
	void cleansLabels() {
		HtmlAnalysis analysis = analyzeForm("""
				<label>이메일 (필수) <input name="email"></label>
				<label for="t">연락처<span class="badge">필수</span></label><input id="t" name="tel">
				<fieldset><legend>음료 <em>선택</em></legend><label><input type="radio" name="drink" value="1"><span>선택</span></label></fieldset>
				<label>이름 * <input name="a"></label>
				<label>나이 <small>(선택)</small> <input type="number" name="age"></label>
				<label>성별 <select name="gender"><option value="">선택해 주세요</option></select></label>
				""");

		assertThat(analysis.fields()).extracting(DetectedField::label).containsExactly("이메일", "연락처", "음료", "이름", "나이", "성별");
		assertThat(analysis.warnings()).containsExactly("선택지가 없는 드롭다운이 있습니다: 성별. 선택지를 넣어 다시 등록해 주세요.");
	}

	@Test
	@DisplayName("이메일 칸이 두 개면 첫 번째만 이메일로, 날짜와 긴 글과 상담 시간은 기타로 분류")
	void onlyFirstContact() {
		assertThat(analyzeForm("<input type=email name=a><input type=email name=b>").fields())
			.extracting(DetectedField::kind)
			.containsExactly(FieldKind.EMAIL, FieldKind.ETC);
		// 이름에 전화나 이메일이 있어도 날짜와 긴 글은 연락 수단이 아님
		assertThat(analyzeForm("""
				<label>전화 상담 희망일<input type="date" name="call_date"></label><label>연락처<input type="tel" name="phone"></label>
				<label>이메일로 받고 싶은 내용<textarea name="want"></textarea></label>
				""").fields()).extracting(DetectedField::kind).containsExactly(FieldKind.ETC, FieldKind.PHONE, FieldKind.ETC);
		assertThat(analyzeForm("""
				<label>전화 상담 가능 시간<input name="phone_time"></label><label>이메일 수신 여부<input name="news"></label>
				<label>연락 받을 전화<input name="call"></label><label>이메일 (답장 시간은 평일)<input type="email" name="mail"></label>
				""").fields()).extracting(DetectedField::kind)
			.containsExactly(FieldKind.ETC, FieldKind.ETC, FieldKind.PHONE, FieldKind.EMAIL);
	}

	@Test
	@DisplayName("바꿀 수 있는 문구는 첫 번째 표시만 사용하고 br은 줄바꿈으로 유지")
	void findsTexts() {
		HtmlAnalysis analysis = HtmlAnalyzer.analyze("""
				<h1 data-edit="title">인스타
				  성장<br> 가이드</h1><h2 data-edit="title">두 번째</h2>
				<form><input name="email"><input type="submit" data-edit="button" value="받기"></form>
				""");

		assertThat(analysis.texts()).isEqualTo(new DetectedTexts("인스타 성장\n가이드", null, "받기"));
	}

	@Test
	@DisplayName("입력칸이나 버튼을 감싼 문구 표시는 바꾸면 함께 사라지므로 제외")
	void ignoresTextAroundInputs() {
		HtmlAnalysis analysis = HtmlAnalyzer.analyze("""
				<div data-edit="title">제목<form><input name="email"><p data-edit="button"><button>받기</button></p></form></div>
				<p data-edit="description">설명</p>
				""");

		assertThat(analysis.texts()).isEqualTo(new DetectedTexts(null, "설명", null));
	}

	@Test
	@DisplayName("입력칸이 없는 검색 form이 앞에 있어도 신청 form을 찾음")
	void skipsEmptyForm() {
		assertThat(HtmlAnalyzer.analyze("<form><button>메뉴</button></form><form><input name=email></form>").fields())
			.hasSize(1);
	}

	@Test
	@DisplayName("표시되지 않거나 저장되지 않는 내용을 안내")
	void warns() {
		assertThat(HtmlAnalyzer.analyze("""
				<link rel="stylesheet" href="https://example.com/a.css"><script src="app.js"></script>
				<style>a{background:url( "data:image/png;base64,AA")}b{background:url(https://example.com/b.png)}</style>
				<img src="data:image/png;base64,AA">
				<form><input name="email"><input><input type="file" name="f">
				<label><input type="checkbox" name="agree">개인정보 수집 동의</label></form>
				""").warnings()).containsExactly(
				"동의 칸이 있습니다. 개인정보 동의는 시스템이 자동으로 표시하므로 HTML에서 빼는 것을 권장합니다.",
				"name이 없는 입력칸 1개는 저장되지 않습니다.", "파일 첨부 칸 1개는 사용할 수 없습니다.",
				"외부 이미지, 폰트, 스크립트 3개는 표시되지 않습니다.");
		assertThat(analyzeForm("<input name=email>").warnings()).isEmpty();
		HtmlAnalysis split = analyzeForm("""
				<fieldset><legend>관심 주제</legend><label><input type="checkbox" name="topic_planning">기획</label>
				<label><input type="checkbox" name="topic_editing">편집</label></fieldset>
				""");
		assertThat(split.fields()).extracting(DetectedField::key).containsExactly("topic_planning", "topic_editing");
		assertThat(split.warnings()).containsExactly(
				"선택지가 각각 다른 항목으로 저장됩니다: 관심 주제. 한 항목으로 저장하려면 선택지의 name을 모두 같게 바꿔 다시 등록해 주세요.");
		assertThat(analyzeForm("""
				<fieldset><legend>관심 주제</legend><label><input type="checkbox" name="topic" value="기획">기획</label>
				<label><input type="checkbox" name="topic" value="편집">편집</label></fieldset>
				<fieldset><legend>요일</legend><input type="checkbox" name="day" value="월"></fieldset>
				<fieldset><legend>기본 정보</legend><input type="radio" name="job" value="학생"><input type="radio" name="job" value="직장인">
				<input type="radio" name="age" value="20대"><input type="radio" name="age" value="30대"></fieldset>
				""").warnings()).isEmpty();
		assertThat(analyzeForm("""
				<fieldset><legend>직업</legend><input type="radio" name="job1" value="학생"><input type="radio" name="job2" value="직장인"></fieldset>
				<fieldset><legend>주제</legend><input type="checkbox" name="topic"><input type="checkbox" name="topic"></fieldset>
				<fieldset><legend>요일</legend><input type="radio" name="day" value=""><input type="radio" name="day" value="화"></fieldset>
				""").warnings()).containsExactly(
				"고른 것과 다른 답이 저장될 수 있습니다: 주제. 선택지마다 value에 선택지 이름을 넣어 다시 등록해 주세요.",
				"고른 것과 다른 답이 저장될 수 있습니다: 요일. 선택지마다 value에 선택지 이름을 넣어 다시 등록해 주세요.",
				"선택지가 각각 다른 항목으로 저장됩니다: 직업. 한 항목으로 저장하려면 선택지의 name을 모두 같게 바꿔 다시 등록해 주세요.");
	}

	@ParameterizedTest(name = "{1}")
	@DisplayName("신청 폼으로 쓸 수 없는 HTML은 이유와 함께 거절")
	@CsvSource(textBlock = """
			<p>안녕하세요</p>,                                                       form 태그를 찾지 못했습니다
			<form><button>신청</button></form>,                                      입력칸을 찾지 못했습니다
			<form><input id="email"></form>,                                         name을 붙여 주세요
			<form><input name="a"><input name="a"></form>,                           name이 같은 입력칸이 있습니다
			<form><input name="a"><input name="p" type="PASSWORD"></form>,           비밀번호 입력칸
			""")
	void rejects(String html, String reason) {
		assertThatThrownBy(() -> HtmlAnalyzer.analyze(html)).isInstanceOf(ApiException.class).hasMessageContaining(reason);
	}

	@Test
	@DisplayName("입력칸은 30개까지 허용")
	void limitsFieldCount() {
		assertThat(analyzeForm(inputs(30)).fields()).hasSize(30);
		assertThatThrownBy(() -> analyzeForm(inputs(31))).hasMessageContaining("30개까지");
	}

	private static String inputs(int count) {
		return IntStream.range(0, count).mapToObj(i -> "<input name=f" + i + ">").collect(Collectors.joining());
	}

}
