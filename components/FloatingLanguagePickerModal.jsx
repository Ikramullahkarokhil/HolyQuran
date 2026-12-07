import React from "react";
import GeneralModal from "./GeneralModal";

const FloatingLanguagePickerModal = ({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
  writingDirection,
  textAlign,
}) => {
  return (
    <GeneralModal
      visible={visible}
      title={title}
      options={options}
      selectedValue={selectedValue}
      onSelect={onSelect}
      onClose={onClose}
      writingDirection={writingDirection}
      textAlign={textAlign}
    />
  );
};

export default FloatingLanguagePickerModal;
